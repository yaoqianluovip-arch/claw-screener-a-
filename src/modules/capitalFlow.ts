/**
 * 资金流向分析系统
 * 北向资金、主力资金、大单追踪
 */

export interface CapitalFlow {
  symbol: string;
  name: string;
  date: string;
  northBoundFlow: number;      // 北向资金净流入（万元）
  mainForceFlow: number;       // 主力资金净流入（万元）
  retailFlow: number;          // 散户资金净流入（万元）
  largeOrderFlow: number;      // 大单净流入（万元）
  mediumOrderFlow: number;     // 中单净流入（万元）
  smallOrderFlow: number;      // 小单净流入（万元）
  turnover: number;            // 成交额（万元）
  turnoverRate: number;        // 换手率
}

export interface MarketSentiment {
  date: string;
  northBoundTotal: number;     // 北向资金总流入
  mainForceTotal: number;      // 主力资金总流入
  limitUpCount: number;        // 涨停家数
  limitDownCount: number;      // 跌停家数
  upCount: number;             // 上涨家数
  downCount: number;           // 下跌家数
  totalTurnover: number;       // 总成交额（亿元）
}

/**
 * 分析个股资金流向
 */
export function analyzeCapitalFlow(flow: CapitalFlow): {
  trend: '强势流入' | '流入' | '平衡' | '流出' | '强势流出';
  mainForceRatio: number;      // 主力占比
  retailRatio: number;         // 散户占比
  signal: '买入' | '观望' | '卖出';
  confidence: number;          // 置信度 0-100
} {
  const totalFlow = flow.mainForceFlow + flow.retailFlow;
  const mainForceRatio = totalFlow !== 0 ? flow.mainForceFlow / totalFlow : 0;
  const retailRatio = totalFlow !== 0 ? flow.retailFlow / totalFlow : 0;
  
  // 判断趋势
  let trend: '强势流入' | '流入' | '平衡' | '流出' | '强势流出' = '平衡';
  if (flow.mainForceFlow > 5000) trend = '强势流入';
  else if (flow.mainForceFlow > 1000) trend = '流入';
  else if (flow.mainForceFlow < -5000) trend = '强势流出';
  else if (flow.mainForceFlow < -1000) trend = '流出';
  
  // 交易信号
  let signal: '买入' | '观望' | '卖出' = '观望';
  let confidence = 50;
  
  if (flow.mainForceFlow > 3000 && flow.northBoundFlow > 1000) {
    signal = '买入';
    confidence = 70 + Math.min(30, (flow.mainForceFlow / 10000) * 10);
  } else if (flow.mainForceFlow < -3000 || flow.retailFlow > 5000) {
    signal = '卖出';
    confidence = 60 + Math.min(30, (Math.abs(flow.mainForceFlow) / 10000) * 10);
  }
  
  // 北向资金加成
  if (flow.northBoundFlow > 2000) {
    confidence += 10;
  } else if (flow.northBoundFlow < -2000) {
    confidence -= 10;
  }
  
  return {
    trend,
    mainForceRatio,
    retailRatio,
    signal,
    confidence: Math.max(0, Math.min(100, confidence))
  };
}

/**
 * 分析市场情绪
 */
export function analyzeMarketSentiment(sentiment: MarketSentiment): {
  overall: '极度乐观' | '乐观' | '中性' | '谨慎' | '恐慌';
  shortTermSignal: '进攻' | '防守' | '观望';
  riskLevel: '高' | '中' | '低';
} {
  let score = 50;
  
  // 涨跌家数
  const advanceDeclineRatio = sentiment.upCount / (sentiment.downCount || 1);
  if (advanceDeclineRatio > 2) score += 15;
  else if (advanceDeclineRatio > 1.5) score += 10;
  else if (advanceDeclineRatio < 0.5) score -= 15;
  else if (advanceDeclineRatio < 0.8) score -= 10;
  
  // 涨跌停家数
  if (sentiment.limitUpCount > 50) score += 10;
  else if (sentiment.limitUpCount < 20) score -= 10;
  
  if (sentiment.limitDownCount > 20) score -= 15;
  else if (sentiment.limitDownCount > 10) score -= 10;
  
  // 北向资金
  if (sentiment.northBoundTotal > 500000) score += 10;
  else if (sentiment.northBoundTotal < -500000) score -= 10;
  
  // 主力资金
  if (sentiment.mainForceTotal > 0) score += 5;
  else score -= 5;
  
  // 判断整体情绪
  let overall: '极度乐观' | '乐观' | '中性' | '谨慎' | '恐慌' = '中性';
  if (score >= 80) overall = '极度乐观';
  else if (score >= 65) overall = '乐观';
  else if (score <= 30) overall = '恐慌';
  else if (score <= 45) overall = '谨慎';
  
  // 短线信号
  let shortTermSignal: '进攻' | '防守' | '观望' = '观望';
  if (score >= 70) shortTermSignal = '进攻';
  else if (score <= 40) shortTermSignal = '防守';
  
  // 风险等级
  let riskLevel: '高' | '中' | '低' = '中';
  if (sentiment.limitDownCount > 30 || sentiment.northBoundTotal < -1000000) {
    riskLevel = '高';
  } else if (score >= 60 && sentiment.limitDownCount < 5) {
    riskLevel = '低';
  }
  
  return { overall, shortTermSignal, riskLevel };
}

/**
 * 筛选资金流入强势股
 */
export function filterStrongStocks(
  flows: CapitalFlow[],
  minMainForce: number = 5000,     // 最小主力流入（万元）
  minNorthBound: number = 1000,    // 最小北向流入
  minTurnoverRate: number = 0.03   // 最小换手率
): CapitalFlow[] {
  return flows
    .filter(f => 
      f.mainForceFlow >= minMainForce &&
      f.northBoundFlow >= minNorthBound &&
      f.turnoverRate >= minTurnoverRate
    )
    .sort((a, b) => {
      // 综合评分：主力 + 北向
      const scoreA = a.mainForceFlow + a.northBoundFlow * 2;
      const scoreB = b.mainForceFlow + b.northBoundFlow * 2;
      return scoreB - scoreA;
    });
}

/**
 * 生成资金流向报告
 */
export function generateCapitalFlowReport(
  flows: CapitalFlow[],
  sentiment: MarketSentiment
): string {
  const sentimentAnalysis = analyzeMarketSentiment(sentiment);
  const strongStocks = filterStrongStocks(flows);
  
  let report = `💰 资金流向分析报告 (${sentiment.date})\n`;
  report += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  
  // 市场情绪
  report += `📊 市场情绪: ${sentimentAnalysis.overall}\n`;
  report += `  短线信号: ${sentimentAnalysis.shortTermSignal} | 风险等级: ${sentimentAnalysis.riskLevel}\n\n`;
  
  report += `📈 市场数据:\n`;
  report += `  上涨: ${sentiment.upCount}家 | 下跌: ${sentiment.downCount}家\n`;
  report += `  涨停: ${sentiment.limitUpCount}家 | 跌停: ${sentiment.limitDownCount}家\n`;
  report += `  北向资金: ${(sentiment.northBoundTotal / 10000).toFixed(2)}亿\n`;
  report += `  主力资金: ${(sentiment.mainForceTotal / 10000).toFixed(2)}亿\n`;
  report += `  成交额: ${sentiment.totalTurnover.toFixed(0)}亿\n\n`;
  
  // 强势股
  if (strongStocks.length > 0) {
    report += `🔥 资金流入强势股 (Top 10):\n\n`;
    strongStocks.slice(0, 10).forEach((stock, i) => {
      const analysis = analyzeCapitalFlow(stock);
      report += `${i + 1}. ${stock.name} (${stock.symbol})\n`;
      report += `   主力: ${(stock.mainForceFlow / 10000).toFixed(2)}亿 | 北向: ${(stock.northBoundFlow / 10000).toFixed(2)}亿\n`;
      report += `   散户: ${(stock.retailFlow / 10000).toFixed(2)}亿 | 换手: ${(stock.turnoverRate * 100).toFixed(2)}%\n`;
      report += `   信号: ${analysis.signal} (置信度${analysis.confidence}%)\n\n`;
    });
  }
  
  // 风险提示
  if (sentiment.limitDownCount > 20) {
    report += `⚠️ 风险提示: 跌停家数较多(${sentiment.limitDownCount}家)，建议防守\n`;
  }
  if (sentiment.northBoundTotal < -500000) {
    report += `⚠️ 风险提示: 北向资金大幅流出，谨慎操作\n`;
  }
  
  return report;
}

/**
 * 北向资金连续流入追踪
 */
export function trackNorthBoundContinuous(
  history: MarketSentiment[],
  days: number = 3
): boolean {
  if (history.length < days) return false;
  
  const recent = history.slice(-days);
  return recent.every(s => s.northBoundTotal > 0);
}

/**
 * 主力资金连续流入个股
 */
export function trackMainForceContinuous(
  flows: CapitalFlow[],
  history: CapitalFlow[][],
    days: number = 3
): CapitalFlow[] {
  const result: CapitalFlow[] = [];
  
  for (const flow of flows) {
    const symbolHistory = history.map(day => 
      day.find(f => f.symbol === flow.symbol)
    ).filter(Boolean);
    
    if (symbolHistory.length >= days) {
      const allPositive = symbolHistory.slice(-days).every(f => (f as CapitalFlow).mainForceFlow > 0);
      if (allPositive) {
        result.push(flow);
      }
    }
  }
  
  return result;
}

// 模拟数据
export function generateMockCapitalFlowData(): { flows: CapitalFlow[]; sentiment: MarketSentiment } {
  const sentiment: MarketSentiment = {
    date: '2026-02-27',
    northBoundTotal: 852000,
    mainForceTotal: -1250000,
    limitUpCount: 45,
    limitDownCount: 8,
    upCount: 2850,
    downCount: 1980,
    totalTurnover: 12580
  };
  
  const flows: CapitalFlow[] = [
    {
      symbol: '000001.SZ',
      name: '平安银行',
      date: '2026-02-27',
      northBoundFlow: 12500,
      mainForceFlow: 28500,
      retailFlow: -12000,
      largeOrderFlow: 32000,
      mediumOrderFlow: -5000,
      smallOrderFlow: -7000,
      turnover: 125000,
      turnoverRate: 0.065
    },
    {
      symbol: '600519.SH',
      name: '贵州茅台',
      date: '2026-02-27',
      northBoundFlow: 28500,
      mainForceFlow: 15200,
      retailFlow: 8500,
      largeOrderFlow: 18000,
      mediumOrderFlow: 4200,
      smallOrderFlow: 9800,
      turnover: 458000,
      turnoverRate: 0.032
    },
    {
      symbol: '300750.SZ',
      name: '宁德时代',
      date: '2026-02-27',
      northBoundFlow: 18200,
      mainForceFlow: -8500,
      retailFlow: 15200,
      largeOrderFlow: -5000,
      mediumOrderFlow: 8200,
      smallOrderFlow: 10500,
      turnover: 385000,
      turnoverRate: 0.085
    }
  ];
  
  return { flows, sentiment };
}

// 测试
if (require.main === module) {
  const { flows, sentiment } = generateMockCapitalFlowData();
  console.log(generateCapitalFlowReport(flows, sentiment));
  
  console.log('\n📊 个股分析:\n');
  flows.forEach(flow => {
    const analysis = analyzeCapitalFlow(flow);
    console.log(`${flow.name}:`);
    console.log(`  趋势: ${analysis.trend}`);
    console.log(`  主力占比: ${(analysis.mainForceRatio * 100).toFixed(1)}%`);
    console.log(`  信号: ${analysis.signal} (${analysis.confidence}%)\n`);
  });
}
