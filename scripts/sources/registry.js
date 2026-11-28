"use strict";
const { createCgjySource } = require("./cgjy-source");
const { createYnGgzySource } = require("./yn-ggzy-source");
const { createChengezhaoSource } = require("./chengezhao-source");
const { createChinabiddingSource } = require("./chinabidding-source");
const { createCuratedSource } = require("./curated-source");
const { createCntcitcSource } = require("./cntcitc-source");

const factories = {
  "cgjy-source": createCgjySource,
  "yn-ggzy-source": createYnGgzySource,
  "chengezhao-source": createChengezhaoSource,
  "chinabidding-source": createChinabiddingSource,
  "curated-source": createCuratedSource,
  "cntcitc-source": createCntcitcSource
};

async function collectOne(source, options = {}) {
  const startedAt = new Date().toISOString();
  try {
    const result = await source.collect();
    return {
      items: result.items || [],
      status: {
        sourceId: source.sourceId,
        sourceName: source.sourceName || source.sourceId,
        status: (result.items || []).length > 0 ? "成功且有结果" : "成功但零结果",
        message: (result.items || []).length === 0 && result.stats && result.stats.coverageNote
          ? result.stats.coverageNote
          : "",
        count: (result.items || []).length,
        stats: result.stats || {},
        startedAt,
        finishedAt: new Date().toISOString()
      }
    };
  } catch (error) {
    return {
      items: [],
      status: {
        sourceId: source.sourceId,
        sourceName: source.sourceName || source.sourceId,
        status: "失败",
        count: 0,
        error: error.message,
        startedAt,
        finishedAt: new Date().toISOString()
      }
    };
  }
}

async function collectEnabled(options = {}) {
  // 可选来源白名单：命令行只跑单来源时设置 COLLECT_SOURCE_IDS=cgjy。
  // 不传时保持原行为（全部启用来源），不影响既有工作流。
  const onlyIds = String(options.sourceIds || process.env.COLLECT_SOURCE_IDS || "")
    .split(",").map((s) => s.trim()).filter(Boolean);
  // cloudSchedule.enabled=false 的来源即使 adapter 存在也不进入云端定时流水线；
  // 可为逐站验收/逐站启用提供明确开关。命令行 onlyIds 只做单站复核，不绕过该开关。
  const sourceConfigs = require("../../config/sources.json").sources.filter((s) =>
    s.enabled && s.adapter && s.cloudSchedule?.enabled !== false &&
    (!onlyIds.length || onlyIds.includes(s.sourceId)));
  const notices = [];
  const statuses = [];
  for (const config of sourceConfigs) {
    const factory = factories[config.adapter];
    if (!factory) continue;
    const source = { sourceId: config.sourceId, sourceName: config.sourceName, ...factory(options) };
    const result = await collectOne(source, options);
    notices.push(...result.items);
    statuses.push(result.status);
  }
  const allFailed = statuses.length > 0 && statuses.every((s) => s.status === "失败");
  const partialFail = statuses.some((s) => s.status === "失败") && !allFailed;
  return { notices, statuses, overall: allFailed ? "全部失败" : partialFail ? "部分失败" : "正常" };
}

module.exports = { collectEnabled, collectOne, factories };
