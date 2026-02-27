# A股股票筛选器设计文档 (claw-screener-a股版)

## 项目概述

基于 claw-screener 架构，适配 A 股市场特点的股票筛选工具。

## 核心改动点

### 1. 数据源替换

| 原数据源 | A股替代方案 | 说明 |
|---------|------------|------|
| Yahoo Finance | AKShare / Tushare | A股主要数据源 |
| SEC EDGAR | 东方财富 / 同花顺 iFinD | 财务数据 |
| S&P 500 成分股 | 沪深300 / 中证500 / 全A股 | 股票池 |

### 2. 技术指标适配

**保留指标：**
- Williams %R (威廉指标) - 判断超卖超卖
- RSI (相对强弱指标) - 替代/补充
- MACD - 趋势判断

**新增 A 股特色指标：**
- 涨停板检测（A股有10%/20%涨跌停限制）
- 换手率分析（A股换手率普遍较高）
- 资金流向（主力/散户资金）
- 北向资金（外资流向）

### 3. 基本面指标调整

**巴菲特 10 公式 A 股适配：**

| # | 原公式 | A股适配 | 说明 |
|---|-------|---------|------|
| 1 | Cash > Total Debt | 货币资金 > 有息负债 | A股报表科目差异 |
| 2 | Debt-to-Equity < 0.5 | 资产负债率 < 60% | A股企业杠杆普遍较高 |
| 3 | ROE > 15% | ROE > 12% | A股优质企业ROE门槛调整 |
| 4 | Current Ratio > 1.5 | 流动比率 > 1.5 | 保持不变 |
| 5 | Operating Margin > 12% | 毛利率 > 25% | A股制造业为主 |
| 6 | Asset Turnover > 0.5 | 总资产周转率 > 0.5 | 保持不变 |
| 7 | Interest Coverage > 3x | 利息保障倍数 > 3 | 保持不变 |
| 8 | Earnings Stability | 连续3年盈利 | 增加时间维度 |
| 9 | FCF > 0 | 经营现金流 > 0 | 保持不变 |
| 10 | Capital Allocation | 分红率 > 20% | A股特色：重视分红 |

**新增 A 股特色指标：**
- 市盈率 (PE) < 行业平均
- 市净率 (PB) < 3
- 营收增长率 > 10%
- 机构持仓比例变化

### 4. 市场特性适配

**A 股特殊规则：**
- 涨跌停板检测（10%/20%）
- ST/退市风险警示
- 停牌检测
- 科创板/创业板特殊标识
- 北交所股票

**交易时间适配：**
- 开盘：9:30
- 收盘：15:00
- 盘中休息：11:30-13:00

## 技术架构

```
claw-screener-a股/
├── src/
│   ├── screening.ts          # 主筛选器（技术面+基本面）
│   ├── technicalOnly.ts      # 纯技术面筛选
│   ├── analyze.ts            # 个股深度分析
│   ├── compoundingMachine.ts # 复利机器筛选
│   ├── watchList.ts          # 自选股管理
│   ├── formulas.ts           # 巴菲特公式计算
│   ├── technicalIndicators.ts # 技术指标计算
│   ├── priceData.ts          # 股价数据获取（AKShare）
│   ├── fundamentalData.ts    # 基本面数据获取
│   ├── database.ts           # SQLite缓存
│   ├── ashareTickers.ts      # A股股票池
│   └── utils.ts              # 工具函数
├── scripts/                  # 辅助脚本
├── package.json
├── tsconfig.json
└── README.md
```

## 数据源实现

### AKShare 集成

```typescript
// src/data/akshareAdapter.ts
import axios from 'axios';

export class AKShareAdapter {
  private baseURL = 'http://localhost:8080/api'; // AKShare HTTP服务

  // 获取A股列表
  async getStockList(): Promise<Stock[]> {
    const response = await axios.get(`${this.baseURL}/stock_zh_a_spot`);
    return response.data;
  }

  // 获取历史行情
  async getHistoryData(symbol: string, period: string = 'daily'): Promise<PriceData[]> {
    const response = await axios.get(`${this.baseURL}/stock_zh_a_hist`, {
      params: { symbol, period }
    });
    return response.data;
  }

  // 获取财务数据
  async getFinancialData(symbol: string): Promise<FinancialData> {
    const response = await axios.get(`${this.baseURL}/stock_financial_report`, {
      params: { symbol }
    });
    return response.data;
  }

  // 获取实时行情
  async getRealTimeQuote(symbol: string): Promise<Quote> {
    const response = await axios.get(`${this.baseURL}/stock_zh_a_spot_em`, {
      params: { symbol }
    });
    return response.data;
  }
}
```

### Tushare 备选

```typescript
// src/data/tushareAdapter.ts
export class TushareAdapter {
  private token: string;

  constructor(token: string) {
    this.token = token;
  }

  // 获取日线数据
  async getDailyData(tsCode: string): Promise<DailyData[]> {
    // Tushare Pro API调用
  }

  // 获取财务指标
  async getFinancialIndicators(tsCode: string): Promise<FinancialIndicators> {
    // Tushare财务数据
  }
}
```

## 核心功能实现

### 1. A股筛选器 (screening.ts)

```typescript
// 主筛选逻辑
export async function screenAStocks(options: ScreenOptions): Promise<ScreenResult[]> {
  const {
    market = 'all',        // 'all' | 'sh' | 'sz' | 'bj' | 'cy' | 'kc'
    minBuffettScore = 5,   // 最低巴菲特评分
    topN = 10,             // 返回前N个
    format = 'text'        // 输出格式
  } = options;

  // 1. 获取股票池
  const tickers = await getAshareTickers(market);

  // 2. 获取技术面数据（Williams %R）
  const technicalData = await Promise.all(
    tickers.map(t => getTechnicalIndicators(t))
  );

  // 3. 筛选超卖股票
  const oversold = technicalData.filter(d => d.williamsR < -80);

  // 4. 获取基本面数据
  const fundamentalData = await Promise.all(
    oversold.map(d => getFundamentalData(d.symbol))
  );

  // 5. 计算巴菲特评分
  const scored = fundamentalData.map(d => ({
    ...d,
    buffettScore: calculateBuffettScore(d)
  }));

  // 6. 筛选优质股票
  const quality = scored.filter(d => d.buffettScore >= minBuffettScore);

  // 7. 计算综合评分并排序
  const ranked = quality
    .map(d => ({
      ...d,
      combinedScore: calculateCombinedScore(d)
    }))
    .sort((a, b) => b.combinedScore - a.combinedScore)
    .slice(0, topN);

  return ranked;
}
```

### 2. 巴菲特公式计算 (formulas.ts)

```typescript
// A股版巴菲特公式
export function calculateBuffettScoreAshare(data: FundamentalData): number {
  let score = 0;

  // 1. 现金 > 有息负债
  if (data.cashAndEquiv > data.interestBearingDebt) score++;

  // 2. 资产负债率 < 60%
  if (data.debtToAsset < 0.6) score++;

  // 3. ROE > 12%
  if (data.roe > 0.12) score++;

  // 4. 流动比率 > 1.5
  if (data.currentRatio > 1.5) score++;

  // 5. 毛利率 > 25%
  if (data.grossMargin > 0.25) score++;

  // 6. 总资产周转率 > 0.5
  if (data.assetTurnover > 0.5) score++;

  // 7. 利息保障倍数 > 3
  if (data.interestCoverage > 3) score++;

  // 8. 连续3年盈利
  if (data.profitableYears >= 3) score++;

  // 9. 经营现金流 > 0
  if (data.operatingCashFlow > 0) score++;

  // 10. 分红率 > 20% 或 ROE > 15%
  if (data.dividendYield > 0.2 || data.roe > 0.15) score++;

  return score;
}
```

### 3. A股特色指标 (ashareIndicators.ts)

```typescript
// A股特色指标
export interface AShareIndicators {
  // 涨跌停状态
  isLimitUp: boolean;
  isLimitDown: boolean;
  limitType: '10%' | '20%' | 'none';

  // 换手率
  turnoverRate: number;  // 换手率%

  // 资金流向
  mainForceFlow: number;     // 主力资金净流入（万元）
  retailFlow: number;        // 散户资金净流入（万元）
  northBoundFlow: number;    // 北向资金净流入（万元）

  // 估值指标
  peTtm: number;             // 市盈率TTM
  pb: number;                // 市净率
  psTtm: number;             // 市销率

  // 市场特征
  marketType: '主板' | '创业板' | '科创板' | '北交所';
  isST: boolean;
  isSuspended: boolean;
}

// 检测涨跌停
export function detectLimit(priceChange: number, marketType: string): LimitStatus {
  const limits = {
    '主板': 0.10,
    '创业板': 0.20,
    '科创板': 0.20,
    '北交所': 0.30
  };

  const limit = limits[marketType] || 0.10;

  if (priceChange >= limit) return { isLimitUp: true, isLimitDown: false };
  if (priceChange <= -limit) return { isLimitUp: false, isLimitDown: true };
  return { isLimitUp: false, isLimitDown: false };
}
```

## 安装与使用

### 安装依赖

```bash
# 安装 Bun
curl -fsSL https://bun.sh/install | bash

# 安装项目依赖
bun install

# 安装 AKShare（Python）
pip install akshare -i https://pypi.tuna.tsinghua.edu.cn/simple

# 启动 AKShare HTTP服务（可选）
python -m akshare.api.server
```

### 配置

```bash
# 配置 Tushare Token（可选，用于高级数据）
export TUSHARE_TOKEN=your_token_here

# 配置代理（如需要）
export HTTP_PROXY=http://127.0.0.1:7890
```

### 使用示例

```bash
# 全市场筛选（技术面+基本面）
bun run src/screening.ts

# 仅沪深300成分股
bun run src/screening.ts --market hs300

# 仅创业板
bun run src/screening.ts --market cy

# 提高基本面门槛
bun run src/screening.ts --min-score 7 --top-n 5

# 纯技术面筛选（快速）
bun run src/technicalOnly.ts --market all

# 分析个股
bun run src/analyze.ts 000001.SZ  # 平安银行
bun run src/analyze.ts 600519.SH  # 贵州茅台

# 复利机器筛选
bun run src/compoundingMachine.ts --market hs300

# 自选股管理
bun run src/watchList.ts add 000001.SZ --notes "银行股龙头"
bun run src/watchList.ts list
```

## 输出格式

### Text 格式

```
📊 A股综合质量筛选 (全市场)
技术面：超卖信号 (Williams %R < -80)
基本面：巴菲特10公式（A股适配版）
最低评分：5/10

扫描结果：
  总股票数：5132
  超卖股票：128
  优质股票：23 (评分 ≥5/10)

Top 10 机会：

1. 000001.SZ 平安银行 — 综合：82.5% | 巴菲特：7/10 | WR: -85.3 | PE: 4.2
2. 600519.SH 贵州茅台 — 综合：79.1% | 巴菲特：8/10 | WR: -82.1 | PE: 28.5
3. 000858.SZ 五粮液   — 综合：76.8% | 巴菲特：7/10 | WR: -81.5 | PE: 18.3
```

### JSON 格式

```json
{
  "market": "all",
  "scanned": 5132,
  "oversold": 128,
  "quality": 23,
  "results": [
    {
      "symbol": "000001.SZ",
      "name": "平安银行",
      "combinedScore": 82.5,
      "buffettScore": 7,
      "williamsR": -85.3,
      "peTtm": 4.2,
      "pb": 0.55,
      "marketType": "主板",
      "industry": "银行"
    }
  ]
}
```

## 与 OpenClaw 集成

### SKILL.md 配置

```yaml
---
name: claw-screener-a股
description: A股股票筛选器，结合技术面（Williams %R超卖信号）与基本面分析（巴菲特10公式A股适配版）。支持全A股、沪深300、创业板、科创板等市场。
homepage: https://github.com/yourname/claw-screener-a股
metadata:
  clawdbot:
    emoji: "📈"
    requires:
      env:
        - TUSHARE_TOKEN  # 可选
      files:
        - ~/.claw-screener-a股-watchlist.json
        - fundamental_cache.db
        - price_cache.db
      runtime: bun >=1.3.1
---
```

### 使用场景

- 每日盘后筛选超卖优质股票
- 监控自选股的技术面变化
- 深度分析个股投资价值
- 寻找长期复利机器

## 风险提示

1. **数据延迟**：免费数据源可能有15分钟延迟
2. **财务数据**：季报/年报披露有滞后性
3. **市场风险**：技术指标不能保证盈利
4. **数据准确性**：建议交叉验证重要数据

## 后续优化方向

1. **实时数据**：接入 WebSocket 实时行情
2. **机器学习**：用 ML 优化选股模型
3. **回测系统**：验证策略历史表现
4. **预警系统**：股价异动自动通知
5. **板块轮动**：行业热度分析
