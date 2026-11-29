"use strict";
/**
 * 诚E招电子采购交易平台适配器（公开页面，低频）。
 * 2026-11-29 起：公开索引 /cms/search.json 恢复为可解析 JSON 数组（约 1.4 万条），
 * 优先用全量索引按标题召回烟草机械公告，再抓详情页正文；索引不可用时回退栏目分页。
 *
 * 合规边界：只读公开页面；不登录、不绕过验证码、不下载需注册/登录的招标文件。
 */
const { HttpClient } = require("../../lib/http-client");
const { stripHtml, sleep, readText } = require("../../lib/text-utils");

const SOURCE = require("../../config/sources.json").sources.find((s) => s.sourceId === "chengezhao");
const KEYWORDS = require("../../config/keywords.json").searchKeywords;

const CATEGORIES = ["项目公告", "变更公告", "中标公示", "结果公告"];
const BASE = "https://www.chengezhao.com/cms/";
const TOBACCO = /烟草|卷烟|烟机|制丝|切丝|切梗|梗丝|烟叶|烟厂|中烟|复烤/;
const MACHINE = /切丝机|切梗机|梗丝机|切梗丝机|制丝|烟机|烟丝|打孔装置|烟机配套设备|包装机组|卷包机组/;
const NON_MACHINE = /后勤|空调维修|法律顾问|货梯|污水处理|网络架构|机房配套|培训教室|档案室|宣传拍摄|快递服务|电梯维保|保洁|纯水站|物业管理|劳务派遣|食堂|绿化|土建|消防改造|办公用品|车辆租赁/;

function extractList(html) {
  const rows = [];
  const re = /<a class="cez-business-main__news-item-date"[^>]*href="([^"]+)"[^>]*>\s*<span>(\d{2}-\d{2})<\/span>\s*<span>(\d{4})<\/span>[\s\S]{0,800}?<h3><a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const href = m[4] || m[1];
    const title = stripHtml(m[5]).trim();
    if (!href || !title) continue;
    rows.push({ detailUrl: new URL(href, "https://www.chengezhao.com").href, title, publishDate: `${m[3]}-${m[2]}` });
  }
  return rows;
}

function parseIndex(text) {
  try {
    const data = JSON.parse(text);
    if (!Array.isArray(data)) return [];
    return data.map((row) => {
      const cats = row.categories || [];
      return {
        title: readText(row.title),
        detailUrl: row.permalink ? new URL(row.permalink, BASE).href : "",
        noticeType: readText(cats[cats.length - 1] || "", "").split("/").pop().trim()
      };
    }).filter((row) => row.title && row.detailUrl);
  } catch {
    return [];
  }
}

function extractBody(html) {
  const m = html.match(/<div class="cez-business-details-main__middle-content[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/i);
  if (m) return stripHtml(m[1]);
  const i = html.search(/一、项目信息|一、项目概况|一、招标条件/);
  return i >= 0 ? stripHtml(html.slice(i, i + 12000)) : "";
}

function parseDetailMeta(html) {
  const title = stripHtml((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || "").trim();
  const date = (html.match(/<h1[^>]*>[\s\S]*?<\/h1>\s*<p>\s*<span>\s*(20\d{2}-\d{2}-\d{2})/i) || [])[1] || "";
  return { title, publishDate: date };
}

function shouldCollect(title) {
  return TOBACCO.test(title) && MACHINE.test(title) && !NON_MACHINE.test(title);
}

function createChengezhaoSource(options = {}) {
  const client = options.httpClient || new HttpClient(options.httpOptions);
  const maxDetails = SOURCE.maxDetails || 40;
  const seen = new Set();

  function makeItem(row, detail) {
    const body = extractBody(detail.text);
    const meta = parseDetailMeta(detail.text);
    const keyword = (row.title.match(MACHINE) || [""])[0];
    return {
      sourceId: SOURCE.sourceId,
      sourceName: SOURCE.sourceName,
      sourceType: "official",
      sourcePriority: 80,
      sourceUrl: SOURCE.urls.home,
      detailUrl: row.detailUrl,
      originalOfficialUrl: row.detailUrl,
      title: meta.title || row.title,
      publishDate: meta.publishDate || row.publishDate || "未披露",
      fullText: body || row.title,
      bodyText: body,
      pageText: stripHtml(detail.text),
      content: (body || row.title).slice(0, 2000),
      noticeType: row.noticeType || "项目公告",
      collectorKeyword: keyword,
      attachments: [],
      discoveredAt: new Date().toISOString()
    };
  }

  async function collect() {
    const items = [];
    const stats = {
      indexRows: 0, indexFiltered: 0, categoryPages: 0, listRows: 0,
      detailAttempts: 0, bodyExtracted: 0, failedCategories: []
    };

    async function collectDetailRows(rows, defaultNoticeType) {
      for (const row of rows) {
        if (items.length >= maxDetails) break;
        if (seen.has(row.detailUrl)) continue;
        seen.add(row.detailUrl);
        stats.detailAttempts += 1;
        const detail = await client.fetch(row.detailUrl, { tag: "chengezhao:detail" });
        if (!detail.ok) { await sleep(150); continue; }
        const body = extractBody(detail.text);
        if (body) stats.bodyExtracted += 1;
        items.push(makeItem({ ...row, noticeType: row.noticeType || defaultNoticeType }, detail));
        await sleep(150);
      }
    }

    // 第一阶段：公开全量索引
    const index = await client.fetch(SOURCE.urls.searchIndex, { tag: "chengezhao:index" });
    if (index.ok) {
      const rows = parseIndex(index.text);
      stats.indexRows = rows.length;
      const filtered = rows.filter((r) => shouldCollect(r.title));
      stats.indexFiltered = filtered.length;
      await collectDetailRows(filtered.slice(0, maxDetails), "");
    }

    // 索引不可用或无命中时回退近期栏目分页
    if (!items.length) {
      const words = [...new Set([...(KEYWORDS.userSupplied || []), ...(KEYWORDS.tobaccoCore || []).slice(0, 3)])].filter((w) => w.length >= 2);
      const maxPages = Number(process.env.CHENGZHAO_PAGES || 12);
      for (const cat of CATEGORIES) {
        let categoryError = "";
        for (let page = 1; page <= maxPages; page += 1) {
          const url = page === 1
            ? `${BASE}categories/业务公告/${encodeURIComponent(cat)}/`
            : `${BASE}categories/业务公告/${encodeURIComponent(cat)}/page/${page}/`;
          const list = await client.fetch(url, { tag: `chengezhao:${cat}:p${page}`, useCache: true });
          if (!list.ok) { categoryError = list.error; break; }
          stats.categoryPages += 1;
          const rows = extractList(list.text);
          stats.listRows += rows.length;
          if (!rows.length) break;
          const filtered = rows.filter((r) => shouldCollect(r.title) || (words.some((w) => r.title.includes(w)) && TOBACCO.test(r.title)));
          await collectDetailRows(filtered, cat);
          if (items.length >= maxDetails) break;
        }
        if (categoryError) stats.failedCategories.push({ category: cat, error: categoryError });
        if (items.length >= maxDetails) break;
      }
    }

    if (!items.length) {
      stats.coverageNote = "公开索引与近期栏目分页均未命中烟草机械设备类公告；非'平台无公告'。";
    }
    stats.candidateCount = stats.indexRows || stats.listRows;
    stats.filteredCount = items.length;
    return { items, stats };
  }

  return { sourceId: SOURCE.sourceId, collect, client };
}

module.exports = { createChengezhaoSource, extractList, parseIndex, parseDetailMeta, extractBody };
