window.CLOUD_RUN_STATUS = {
  "schemaVersion": "1.0.0",
  "status": "success",
  "mode": "cloud-collect-only",
  "deployed": true,
  "executionEnv": "github-actions",
  "noExternalSend": true,
  "runId": "48971253045",
  "trigger": "定时",
  "triggeredSchedule": "35 22 * * *",
  "plannedBeijing": {
    "primary": "03:35",
    "fallback": "06:35"
  },
  "startedAt": "2026-12-12T11:56:02.489Z",
  "finishedAt": "2026-12-12T12:07:03.858Z",
  "startedBeijing": "2026年12月12日 19:56",
  "finishedBeijing": "2026年12月12日 20:07",
  "nextScheduled": {
    "iso": "2026-12-12T19:35:00.000Z",
    "beijing": "2026年12月13日 03:35",
    "label": "主任务 03:35（次日）"
  },
  "sources": [
    {
      "sourceId": "cgjy",
      "sourceName": "中烟电子采购平台",
      "status": "成功但零结果",
      "count": 0,
      "error": "",
      "candidateCount": 0,
      "filteredCount": 0,
      "stats": {
        "listPageCount": 0,
        "candidateCount": 0,
        "detailAttemptCount": 0,
        "failedKeywords": [
          {
            "keyword": "切丝",
            "page": 1,
            "error": "fetch failed"
          },
          {
            "keyword": "切梗",
            "page": 1,
            "error": "fetch failed"
          },
          {
            "keyword": "切梗丝机",
            "page": 1,
            "error": "fetch failed"
          },
          {
            "keyword": "全厂备品配件",
            "page": 1,
            "error": "fetch failed"
          },
          {
            "keyword": "梗丝机",
            "page": 1,
            "error": "fetch failed"
          },
          {
            "keyword": "切叶",
            "page": 1,
            "error": "fetch failed"
          },
          {
            "keyword": "制丝",
            "page": 1,
            "error": "fetch failed"
          },
          {
            "keyword": "动力要配件",
            "page": 1,
            "error": "fetch failed"
          }
        ]
      },
      "db": {
        "inserted": 0,
        "updated": 0,
        "duplicate": 15,
        "mergedSources": 0
      }
    },
    {
      "sourceId": "yn-ggzy",
      "sourceName": "云南省公共资源交易信息网",
      "status": "成功但零结果",
      "count": 0,
      "error": "关键词检索与最新列表范围内未命中烟草机械设备类公告；非'平台无公告'。",
      "candidateCount": 0,
      "filteredCount": 0,
      "stats": {
        "keywordCount": 5,
        "keywordRows": 0,
        "candidateCount": 0,
        "listPageCount": 0,
        "detailAttemptCount": 0,
        "filteredNoise": 0,
        "coverageNote": "关键词检索与最新列表范围内未命中烟草机械设备类公告；非'平台无公告'。"
      },
      "db": null
    },
    {
      "sourceId": "chengezhao",
      "sourceName": "诚E招电子采购交易平台",
      "status": "成功且有结果",
      "count": 5,
      "error": "",
      "candidateCount": 14693,
      "filteredCount": 5,
      "stats": {
        "indexRows": 14693,
        "indexFiltered": 5,
        "categoryPages": 0,
        "listRows": 0,
        "detailAttempts": 5,
        "bodyExtracted": 5,
        "failedCategories": [],
        "candidateCount": 14693,
        "filteredCount": 5
      },
      "db": {
        "inserted": 0,
        "updated": 0,
        "duplicate": 5,
        "mergedSources": 2
      }
    },
    {
      "sourceId": "cntcitc",
      "sourceName": "中招国际招标有限公司",
      "status": "成功且有结果",
      "count": 40,
      "error": "",
      "candidateCount": 62,
      "filteredCount": 40,
      "stats": {
        "keywordCount": 6,
        "listPageCount": 8,
        "candidateCount": 62,
        "filteredCount": 40,
        "detailFetchCount": 40,
        "bodyExtracted": 40,
        "duplicateInSource": 17,
        "failedKeywords": []
      },
      "db": {
        "inserted": 0,
        "updated": 0,
        "duplicate": 40,
        "mergedSources": 10
      }
    },
    {
      "sourceId": "chinabidding",
      "sourceName": "采购与招标网",
      "status": "成功但零结果",
      "count": 0,
      "error": "移动端列表当前扫描范围内未命中关键词；该站无关键词检索接口，逐页扫描覆盖有限，非'平台无公告'。",
      "candidateCount": 400,
      "filteredCount": 0,
      "stats": {
        "pages": 20,
        "listRows": 400,
        "detailAttempts": 0,
        "failedChannels": [],
        "coverageNote": "移动端列表当前扫描范围内未命中关键词；该站无关键词检索接口，逐页扫描覆盖有限，非'平台无公告'。"
      },
      "db": null
    },
    {
      "sourceId": "cgjy-curated",
      "sourceName": "中烟电子采购平台（人工核验补录）",
      "status": "成功且有结果",
      "count": 15,
      "error": "",
      "candidateCount": 15,
      "filteredCount": 15,
      "stats": {
        "candidateCount": 15,
        "note": "人工核验补录：原文可打开且与线上站点核对不重复",
        "coverageNote": ""
      },
      "db": {
        "inserted": 0,
        "updated": 0,
        "duplicate": 15,
        "mergedSources": 0
      }
    }
  ],
  "sourceSummary": {
    "success": 3,
    "empty": 3,
    "failed": 0
  },
  "counts": {
    "fetched": 60,
    "excluded": 23,
    "duplicate": 60,
    "inserted": 0,
    "updated": 0,
    "mergedSources": 12,
    "notices": 75,
    "projects": 75,
    "compactedRows": 46,
    "bySource": {
      "chengezhao": {
        "inserted": 0,
        "updated": 0,
        "duplicate": 5,
        "mergedSources": 2
      },
      "cntcitc": {
        "inserted": 0,
        "updated": 0,
        "duplicate": 40,
        "mergedSources": 10
      },
      "cgjy": {
        "inserted": 0,
        "updated": 0,
        "duplicate": 15,
        "mergedSources": 0
      }
    }
  },
  "collectResult": "success",
  "saveResult": "success",
  "buildResult": "success",
  "deployResult": "pending-deploy",
  "verifyResult": "not-verified",
  "dataSavedAt": "2026-12-12T12:07:03.858Z",
  "lastSuccessCollectedAt": "2026-12-12T12:07:03.858Z",
  "lastDeployedAt": null,
  "lastDeployedRunId": null,
  "lastPublishedDataAt": null,
  "database": {
    "before": {
      "exists": true,
      "integrity": "ok",
      "notices": 75
    },
    "after": {
      "exists": true,
      "integrity": "ok",
      "notices": 75
    }
  },
  "initializedFirstRun": false,
  "message": "",
  "build": {
    "result": "success",
    "files": 11
  }
};
