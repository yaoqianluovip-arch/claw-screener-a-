---
name: claw-screener-a股
description: A股股票筛选器，结合技术面（Williams %R超卖信号）与基本面分析（巴菲特10公式A股适配版），新增超短线策略模块（涨停监测、龙虎榜分析、资金流向、情绪指标、事件雷达）。支持全A股、沪深300、创业板、科创板等市场筛选，提供个股深度分析和交易计划生成。
homepage: https://github.com/yourname/claw-screener-a股
metadata:
  clawdbot:
    emoji: "📈"
    requires:
      env:
        - TUSHARE_TOKEN  # 可选，用于高级数据
      files:
        - ~/.claw-screener-a股-watchlist.json
        - stock_cache.db
        - shortterm_picks.json
      runtime: bun >=1.3.1
      config_paths: []
---

# Claw-Screener A股版

基于 [claw-screener](https://github.com/rsoutar/claw-screener) 架构，适配 A 股市场特点的股票筛选工具，新增超短线策略模块。

## 功能特性

### 1. 综合筛选 (screening.ts)
结合技术面和基本面的双重筛选：
- **技术面**: Williams %R 超卖信号 (< -80)
- **基本面**: 巴菲特10公式 A股适配版
- **综合评分**: 技术面30% + 基本面70%

### 2. 超短线策略 (shortterm.ts) ⭐ 新增
整合五大模块的统一选股入口：

| 模块 | 功能 | 策略 |
|-----|------|------|
| **涨停监测** | 首板/连板筛选、封单质量评分 | 涨停接力 |
| **龙虎榜分析** | 游资动向、量化席位识别 | 龙虎榜跟随 |
| **资金流向** | 北向资金、主力资金追踪 | 资金流入 |
| **情绪指标** | 冰点/高潮判断、周期策略 | 情绪冰点反弹 |
| **事件雷达** | 政策/公告/新闻监控 | 事件驱动 |

### 3. 个股深度分析 (analyze.ts)
单只股票的全面分析，包括：
- 实时行情
- 技术指标（Williams %R、RSI、MACD、均线）
- 巴菲特10公式评分

### 4. 复利机器筛选 (compoundingMachine.ts)
寻找高质量复利增长股（ROIC、营收增长、分红等）。

### 5. 自选股管理 (watchList.ts)
跟踪关注的股票，设置价格提醒。

## 超短线策略使用

### 综合选股（推荐）

```bash
# 运行超短线综合策略
bun run shortterm

# 或带参数
bun run shortterm --risk=激进 --max-positions=3 --min-confidence=75
```

### 单一模块策略

```bash
# 仅涨停监测
bun run shortterm:limitup

# 仅龙虎榜分析
bun run shortterm:dragon

# 仅资金流向
bun run shortterm:capital

# 仅情绪指标
bun run shortterm:emotion

# 仅事件雷达
bun run shortterm:event
```

### 策略参数

| 参数 | 说明 | 默认值 |
|-----|------|--------|
| `--mode` | 策略模式 | comprehensive |
| `--risk` | 风险等级（保守/平衡/激进） | 平衡 |
| `--max-positions` | 最大持仓数 | 5 |
| `--min-confidence` | 最小置信度 | 70 |
| `--holding-period` | 持有天数 | 1 |

## A股特色适配

### 巴菲特10公式 A股版

| # | 指标 | A股标准 |
|---|-----|---------|
| 1 | 现金/负债 | 货币资金 > 有息负债 |
| 2 | 资产负债率 | < 60% |
| 3 | ROE | > 12% |
| 4 | 流动比率 | > 1.5 |
| 5 | 毛利率 | > 25% |
| 6 | 资产周转率 | > 0.5 |
| 7 | 利息保障倍数 | > 3 |
| 8 | 盈利稳定性 | 连续3年盈利 |
| 9 | 经营现金流 | > 0 |
| 10 | 股东回报 | 分红率 > 20% 或 ROE > 15% |

### 超短线因子

- **涨停封单**: >5000万，封单占流通盘 >5%
- **龙虎榜**: 机构+游资共振，避开量化席位
- **资金流向**: 主力净流入 >5000万，北向连续流入
- **情绪周期**: 冰点期试错，主升期进攻，退潮期空仓
- **换手率**: 5%-15%为佳，>20%警惕出货

## 安装

### 前提条件

- [Bun](https://bun.sh) (>=1.3.1)
- Tushare Pro Token（可选，用于实时数据）

### 安装步骤

```bash
# 1. 克隆仓库
git clone https://github.com/yourname/claw-screener-a股.git
cd claw-screener-a股

# 2. 安装依赖
bun install

# 3. 配置 Tushare Token（可选）
export TUSHARE_TOKEN=your_token_here

# 4. 运行测试
bun run shortterm
```

## 使用方法

### 超短线交易计划

```bash
# 生成今日交易计划
bun run shortterm

# 激进型，最多3只，置信度≥75%
bun run shortterm --risk=激进 --max-positions=3 --min-confidence=75

# 保守型，最多2只
bun run shortterm --risk=保守 --max-positions=2
```

输出示例：
```
📋 超短线交易计划 (2026-02-27)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

⚙️ 策略配置: 平衡型 | 持仓≤5只 | 持有1天

🎯 入选标的 (3只):

1. ✨ 海康威视 (002415.SZ)
   策略: 涨停接力 | 置信度: 85%
   建议仓位: 20%
   参考价: ¥32.80
   止损: ¥31.82 | 目标: ¥34.44
   持有: 1天
   理由:
     • 首板，封单质量88分
     • 涨停时间: 09:35
     • 封单: 0.85亿
     • 次日高开概率: 85%
     • 龙虎榜: 机构主导，可关注

⚠️ 风险控制:
  • 单只仓位不超过30%
  • 总仓位不超过80%
  • 严格止损，跌破止损价立即离场
```

### 基础筛选

```bash
# 全市场筛选
bun run screening

# 仅沪深300
bun run screening --market hs300

# 仅创业板
bun run screening --market cy

# 提高基本面门槛
bun run screening --min-score 7 --top-n 5
```

### 个股分析

```bash
# 分析平安银行
bun run analyze 000001.SZ

# 分析贵州茅台
bun run analyze 600519.SH
```

## 数据源

- **行情数据**: Tushare Pro / 东方财富
- **财务数据**: Tushare Pro / 东方财富
- **龙虎榜**: 交易所公开数据
- **资金流向**: 东方财富

## 与 OpenClaw 集成

### 作为 Skill 使用

```typescript
// 在 OpenClaw 中调用
const result = await runShortTermStrategy({
  mode: 'comprehensive',
  riskLevel: '平衡',
  maxPositions: 5
});
```

### 定时任务

```bash
# 每日开盘前生成交易计划
0 9 * * 1-5 cd /path/to/claw-screener-a股 && bun run shortterm > /tmp/shortterm_plan.txt
```

## 风险提示

1. **超短线风险极高**，不适合所有投资者
2. **数据延迟**：免费数据源可能有15分钟延迟
3. **滑点成本**：频繁交易产生较高手续费
4. **量化碾压**：散户在速度、信息、纪律上全面劣势
5. **严格止损**：单次亏损控制在3%以内

## License

MIT
