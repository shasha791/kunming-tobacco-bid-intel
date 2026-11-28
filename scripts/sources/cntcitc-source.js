"use strict";
/**
 * 中招国际招标有限公司官网适配器（公开搜索表单 + 公开详情页，低频）。
 * 实测：POST https://www.cntcitc.com.cn/search.html
 *   keyword=<词>&startTime=&endTime=&currentPage=<页>
 * 返回列表含栏目名、发布日期与 more.html?chanType=3&chanId=&contentId= 详情直链；
 * 详情页正文位于 div.WordSection1，服务端渲染，项目编号/标段/截止时间可直接提取。
 *
 * 合规边界：只读公开入口；不登录、不绕过验证码、不下载需 CA/付费的招标文件。
 * 源文件 robots.txt 返回 404（无禁止规则）；遇到访问控制即按失败处理，不伪装通过。
 */
const { HttpClient } = require("../../lib/http-client");
const { stripHtml, sleep } = require("../../lib/text-utils");

const SOURCE = require("../../config/sources.json").sources.find((s) => s.sourceId === "cntcitc");
const BASE = "https://www.cntcitc.com.cn/";

// 烟草机械语境：只保留设备/产线/配套/改造类，排除纯材料、后勤与服务采购。
const TOBACCO = /烟草|卷烟|烟机|中烟|制丝|切丝|切梗|梗丝|烟叶|复烤/;
const MACHINE = /烟机|烟草机械|制丝|切丝|切梗|梗丝|烟丝切割|卷烟机|包装机|打孔装置|配套设备|设备|机械|机组|生产线|电控系统|动力设备|备品备件|配件|改造|维修|大修/;
const MATERIAL_OR_SERVICE_ONLY = /接装纸|框架纸|烟用材料|滤嘴棒|宣传拍摄|快递服务|电梯维保|保洁|纯水站|物业管理|劳务派遣|食堂|绿化|土建|消防改造|办公用品|车辆租赁/;

function parseSearchRows(html) {
  const rows = [];
  const re = /<li>\s*([^<]+?)--\s*(20\d{2}-\d{2}-\d{2})&nbsp;&nbsp;<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const title = stripHtml(m[4]).trim();
    if (!title) continue;
    rows.push({
      typeLabel: stripHtml(m[1]).trim(),
      publishDate: m[2],
      detailUrl: new URL(m[3], BASE).href,
      title
    });
  }
  return rows;
}

function parseDetail(html) {
  const title = stripHtml((html.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i) || [])[1] || "").trim();
  const date = (html.match(/<span class="date">[\s\S]{0,120}?(20\d{2}-\d{2}-\d{2})/) || [])[1] || "";
  const start = html.search(/<div class="WordSection1">/i);
  let bodyText = "";
  if (start >= 0) {
    const tail = html.slice(start);
    const endMarkers = [/<div><em style="width:100%">本页访问地址/, /<div class="page">/i];
    let end = tail.length;
    for (const marker of endMarkers) {
      const at = tail.search(marker);
      if (at > 0) end = Math.min(end, at);
    }
    bodyText = stripHtml(tail.slice(0, end)
      .replace(/<head[\s\S]*?<\/head>/gi, " ")
      .replace(/<title[\s\S]*?<\/title>/gi, " ")
      .replace(/<html[^>]*>|<\/html>|<body[^>]*>|<\/body>/gi, " "))
      .replace(/\s{2,}/g, " ")
      .trim();
  }
  return {
    titleFromPage: title,
    publishDate: date,
    bodyText,
    pageText: stripHtml(html),
    extractionStatus: bodyText ? "成功" : "提取待核实"
  };
}

function createCntcitcSource(options = {}) {
  const client = options.httpClient || new HttpClient(options.httpOptions);
  const cfg = SOURCE;

  async function collect() {
    const items = [];
    const seenUrls = new Set();
    const stats = {
      keywordCount: 0,
      listPageCount: 0,
      candidateCount: 0,
      filteredCount: 0,
      detailFetchCount: 0,
      bodyExtracted: 0,
      duplicateInSource: 0,
      failedKeywords: []
    };
    const words = [...new Set([
      ...(cfg.searchKeywords || []),
      ...(require("../../config/keywords.json").searchKeywords.userSupplied || []).slice(0, 2)
    ])].slice(0, cfg.maxKeywords || 6);

    for (const keyword of words) {
      stats.keywordCount += 1;
      let keywordFailed = false;
      for (let page = 1; page <= (cfg.maxPagesPerKeyword || 2); page += 1) {
        const body = new URLSearchParams({
          keyword, startTime: "", endTime: "", currentPage: String(page)
        }).toString();
        const list = await client.fetch(cfg.urls.search, {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8" },
          body,
          tag: `cntcitc:search:${keyword}:p${page}`
        });
        if (!list.ok) {
          keywordFailed = true;
          stats.failedKeywords.push({ keyword, page, error: list.error });
          break;
        }
        stats.listPageCount += 1;
        const rows = parseSearchRows(list.text);
        stats.candidateCount += rows.length;
        if (!rows.length) break;
        for (const row of rows) {
          if (items.length >= (cfg.maxDetails || 40)) break;
          if (!TOBACCO.test(row.title) || !MACHINE.test(row.title)) continue;
          if (MATERIAL_OR_SERVICE_ONLY.test(row.title)) continue;
          if (seenUrls.has(row.detailUrl)) { stats.duplicateInSource += 1; continue; }
          seenUrls.add(row.detailUrl);
          stats.filteredCount += 1;
          stats.detailFetchCount += 1;
          const detail = await client.fetch(row.detailUrl, { tag: "cntcitc:detail" });
          if (!detail.ok) continue;
          const d = parseDetail(detail.text);
          if (d.bodyText) stats.bodyExtracted += 1;
          const bodyText = d.bodyText || row.title;
          items.push({
            sourceId: cfg.sourceId,
            sourceName: cfg.sourceName,
            sourceType: "official",
            sourcePriority: 90,
            sourceUrl: cfg.urls.home,
            detailUrl: row.detailUrl,
            originalOfficialUrl: row.detailUrl,
            title: d.titleFromPage || row.title,
            publishDate: d.publishDate || row.publishDate,
            fullText: bodyText,
            bodyText: d.bodyText,
            pageText: d.pageText,
            content: bodyText.slice(0, 2000),
            noticeType: row.typeLabel,
            collectorKeyword: keyword,
            attachments: [],
            discoveredAt: new Date().toISOString()
          });
          await sleep(120);
        }
        if (items.length >= (cfg.maxDetails || 40)) break;
      }
      if (keywordFailed) continue;
    }
    if (!items.length) {
      stats.coverageNote = "公开搜索词在当前覆盖范围内未命中烟草机械设备类公告；非平台无公告，可能是近期待更新。";
    }
    return { items, stats };
  }

  return { sourceId: cfg.sourceId, collect, client };
}

module.exports = { createCntcitcSource, parseSearchRows, parseDetail };
