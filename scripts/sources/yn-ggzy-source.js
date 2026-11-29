"use strict";
/**
 * 云南省公共资源交易信息网适配器（公开 API，低频）。
 * 2026-11-29 起：实测 getCgggList/getZbjgList/getGzsxList 支持 title 关键词参数，
 * 先按烟草机械词做定向检索；检索无命中时回退最新列表逐页扫描。
 * 遵守：不登录、不绕验证码；附件下载条件各异，仅保留公开原文链接。
 */
const { HttpClient } = require("../../lib/http-client");
const { stripHtml, readText, toIso } = require("../../lib/text-utils");

const SOURCE = require("../../config/sources.json").sources.find((s) => s.sourceId === "yn-ggzy");
const KEYWORDS = require("../../config/keywords.json").tobaccoContext.buyer;
const MACHINE = /切丝机|切梗机|梗丝机|制丝|烟机|烟丝|打孔装置|包装机组|卷包机组/;

const API_BASE = "https://ggzy.yn.gov.cn/ynggfwpt-home-api";

function normalizeDate(value) {
  const text = readText(value);
  if (/^\d{14}$/.test(text)) return `${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6, 8)}`;
  const match = text.match(/20\d{2}[-/.年]\d{1,2}[-/.月]\d{1,2}/);
  if (!match) return "未披露";
  const parts = match[0].match(/\d+/g) || [];
  return `${parts[0]}-${String(parts[1]).padStart(2, "0")}-${String(parts[2]).padStart(2, "0")}`;
}

function isTobaccoRelated(item) {
  const text = `${readText(item.bulletintitle)} ${readText(item.purchaseprojectname)}`;
  return KEYWORDS.some((k) => text.includes(k)) || /切丝机|切梗|烟机|制丝/.test(text);
}

function isCandidate(item) {
  const title = readText(item.bulletintitle);
  return isTobaccoRelated(item) && MACHINE.test(title);
}

function createYnGgzySource(options = {}) {
  const client = options.httpClient || new HttpClient(options.httpOptions);
  const cfg = SOURCE;
  const endpoints = cfg.endpoints || [];
  const pageSize = cfg.pageSize || 30;
  const maxDetails = cfg.maxDetails || 30;

  async function collect() {
    const items = [];
    const seen = new Set();
    const stats = {
      keywordCount: 0, keywordRows: 0, candidateCount: 0,
      listPageCount: 0, detailAttemptCount: 0, filteredNoise: 0
    };

    async function addRows(rows, endpoint) {
      for (const row of rows) {
        if (items.length >= maxDetails) break;
        const guid = readText(row.guid);
        if (!guid || seen.has(guid)) continue;
        if (!isCandidate(row)) { stats.filteredNoise += 1; continue; }
        seen.add(guid);
        stats.detailAttemptCount += 1;
        const detailResult = await client.fetchJson(`${API_BASE}${endpoint.detail}?guid=${encodeURIComponent(guid)}`, {
          tag: `yn-ggzy:detail`
        });
        let fullText = "";
        if (detailResult.ok && detailResult.json?.code === "1") {
          const value = detailResult.json.value || {};
          fullText = stripHtml(value.bulletincontent || value.content || readText(row.bulletintitle));
        }
        const title = readText(row.bulletintitle);
        const detailUrl = `https://ggzy.yn.gov.cn/#/detail?guid=${guid}`;
        items.push({
          sourceId: cfg.sourceId,
          sourceName: cfg.sourceName,
          sourceType: "official",
          sourcePriority: 70,
          sourceUrl: cfg.urls.home,
          detailUrl,
          originalOfficialUrl: detailUrl,
          title,
          publishDate: normalizeDate(row.bulletinstarttime || row.createTime),
          fullText: fullText || title,
          content: (fullText || title).slice(0, 2000),
          noticeType: endpoint.label,
          province: "云南",
          city: readText(row.secondAreaName || row.areaName, "待核实"),
          projectNo: readText(row.purchaseprojectcode, "未披露"),
          attachments: [],
          discoveredAt: toIso(new Date())
        });
      }
    }

    // 第一阶段：按烟草机械词定向检索（title 参数实测生效）
    for (const keyword of (cfg.searchKeywords || []).slice(0, cfg.maxKeywords || 5)) {
      stats.keywordCount += 1;
      for (const endpoint of endpoints) {
        const result = await client.fetchJson(`${API_BASE}${endpoint.list}`, {
          method: "POST",
          body: { pageNum: 1, pageSize, title: keyword },
          headers: { "content-type": "application/json" },
          tag: `yn-ggzy:keyword:${keyword}:${endpoint.label}`
        });
        if (!result.ok || result.json?.code !== "1") continue;
        const rows = result.json?.value?.list || [];
        stats.keywordRows += rows.length;
        stats.candidateCount += rows.length;
        await addRows(rows, endpoint);
        if (items.length >= maxDetails) break;
      }
      if (items.length >= maxDetails) break;
    }

    // 第二阶段：定向检索无命中时，回退最新列表扫描
    if (!items.length) {
      for (const endpoint of endpoints) {
        for (let page = 1; page <= (cfg.maxPagesPerEndpoint || 2); page += 1) {
          const result = await client.fetchJson(`${API_BASE}${endpoint.list}`, {
            method: "POST",
            body: { pageNum: page, pageSize },
            headers: { "content-type": "application/json" },
            tag: `yn-ggzy:${endpoint.label}:p${page}`
          });
          if (!result.ok || result.json?.code !== "1") break;
          stats.listPageCount += 1;
          const rows = result.json?.value?.list || [];
          stats.candidateCount += rows.length;
          if (!rows.length) break;
          await addRows(rows, endpoint);
          if (items.length >= maxDetails) break;
        }
        if (items.length >= maxDetails) break;
      }
    }

    if (!items.length) {
      stats.coverageNote = "关键词检索与最新列表范围内未命中烟草机械设备类公告；非'平台无公告'。";
    }
    return { items, stats };
  }

  return { sourceId: cfg.sourceId, collect, client };
}

module.exports = { createYnGgzySource, isTobaccoRelated, normalizeDate };
