#!/usr/bin/env node
/**
 * 安孚科技 (603031) 超短线模拟评测
 */

console.log('╔════════════════════════════════════════════════════════════╗');
console.log('║     安孚科技 (603031) 超短线评测                         ║');
console.log('╚════════════════════════════════════════════════════════════╝\n');

// 模拟安孚科技数据
const ANFU_TECH = {
  symbol: '603031.SH',
  name: '安孚科技',
  industry: '电子元器件',
  concept: ['芯片', '半导体', '消费电子'],
  
  // 基本面数据
  price: 28.50,
  peTtm: 45.2,
  pb: 3.8,
  marketCap: 32.5, // 亿
  
  // 涨停数据（假设今日涨停）
  limitUp: {
    price: 28.50,
    limitUpTime: '09:48',
    type: '首板',
    sealAmount: 6800, // 万
    sealRatio: 0.06,  // 6%
    turnover: 0.08,   // 8%
    brokenTimes: 0,
    volumeRatio: 3.2
  },
  
  // 龙虎榜数据（假设）
  dragonTiger: {
    buyAmount: 28500,
    sellAmount: 15200,
    netAmount: 13300,
    seats: [
      { name: '机构专用', type: '机构', net: 8500 },
      { name: '华泰证券深圳益田路', type: '游资', net: 4200 },
      { name: '中金上海分公司', type: '量化', net: -2800 },
      { name: '东财拉萨团结路', type: '散户', net: 3400 }
    ]
  },
  
  // 资金流向（假设）
  capitalFlow: {
    mainForce: 12500,    // 主力净流入（万）
    northBound: 3800,    // 北向净流入（万）
    retail: -4200,       // 散户净流入（万）
    largeOrder: 15200,   // 大单净流入（万）
    turnoverRate: 0.08   // 换手率
  },
  
  // 近期走势（模拟）
  recentPrices: [
    { date: '2026-02-20', close: 24.50, high: 25.20, low: 24.30 },
    { date: '2026-02-21', close: 24.80, high: 25.50, low: 24.60 },
    { date: '2026-02-24', close: 25.30, high: 26.00, low: 25.10 },
    { date: '2026-02-25', close: 25.80, high: 26.50, low: 25.60 },
    { date: '2026-02-26', close: 25.90, high: 26.80, low: 25.70 },
    { date: '2026-02-27', close: 28.50, high: 28.50, low: 26.20 } // 涨停
  ]
};

// ==================== 评测算法 ====================

function calculateSealQuality(limitUp) {
  let score = 50;
  
  // 封单金额评分
  if (limitUp.sealAmount >= 10000) score += 20;
  else if (limitUp.sealAmount >= 5000) score += 15;
  else if (limitUp.sealAmount >= 3000) score += 10;
  else score -= 10;
  
  // 封单比例评分
  if (limitUp.sealRatio >= 0.10) score += 15;
  else if (limitUp.sealRatio >= 0.05) score += 10;
  else score -= 10;
  
  // 涨停时间评分
  const hour = parseInt(limitUp.limitUpTime.split(':')[0]);
  const minute = parseInt(limitUp.limitUpTime.split(':')[1]);
  if (hour <= 9 && minute <= 35) score += 15;
  else if (hour <= 10) score += 10;
  else score += 5;
  
  // 换手率评分
  if (limitUp.turnover <= 0.05) score += 10;
  else if (limitUp.turnover >= 0.15) score -= 10;
  
  // 炸板扣分
  score -= limitUp.brokenTimes * 10;
  
  return Math.max(0, Math.min(100, score));
}

function predictNextDayPremium(limitUp) {
  let probability = 50;
  let riskLevel = '中';
  
  // 涨停时间因子
  const hour = parseInt(limitUp.limitUpTime.split(':')[0]);
  const minute = parseInt(limitUp.limitUpTime.split(':')[1]);
  if (hour <= 9 && minute <= 35) {
    probability += 15;
    riskLevel = '低';
  } else if (hour <= 10) {
    probability += 10;
  } else if (hour >= 14) {
    probability -= 10;
    riskLevel = '高';
  }
  
  // 封单因子
  if (limitUp.sealAmount >= 10000) probability += 10;
  else if (limitUp.sealAmount < 3000) {
    probability -= 10;
    riskLevel = '高';
  }
  
  // 首板加分
  probability += 5;
  
  return { probability: Math.max(0, Math.min(100, probability)), riskLevel };
}

function analyzeDragonTiger(dragonTiger) {
  const { seats, netAmount } = dragonTiger;
  
  const institution = seats.filter(s => s.type === '机构').reduce((sum, s) => sum + s.net, 0);
  const youzi = seats.filter(s => s.type === '游资').reduce((sum, s) => sum + s.net, 0);
  const quant = seats.filter(s => s.type === '量化').reduce((sum, s) => sum + s.net, 0);
  const retail = seats.filter(s => s.type === '散户').reduce((sum, s) => sum + s.net, 0);
  
  let mainForce = '混合';
  if (institution > 5000 && institution > youzi) mainForce = '机构主导';
  else if (youzi > 5000) mainForce = '游资主导';
  else if (quant > 3000) mainForce = '量化参与';
  
  let sentiment = netAmount > 10000 && institution > 0 ? '强势' : netAmount < -5000 || retail > 5000 ? '弱势' : '中性';
  let riskLevel = quant > 5000 || retail > 5000 ? '高' : institution > 8000 ? '低' : '中';
  let suggestion = sentiment === '强势' && riskLevel === '低' ? '可关注，次日低吸' : riskLevel === '高' ? '回避，量化或散户主导' : '观望';
  
  return { mainForce, sentiment, riskLevel, suggestion, institution, youzi, quant, retail };
}

function analyzeCapitalFlow(capitalFlow) {
  const { mainForce, northBound, retail, turnoverRate } = capitalFlow;
  
  let signal = '观望';
  let confidence = 50;
  
  if (mainForce > 10000 && northBound > 2000) {
    signal = '强势买入';
    confidence = 80;
  } else if (mainForce > 5000 && northBound > 0) {
    signal = '买入';
    confidence = 70;
  } else if (mainForce < -5000 || retail > 5000) {
    signal = '卖出';
    confidence = 65;
  }
  
  // 换手率评估
  let turnoverRating = '正常';
  if (turnoverRate > 0.15) turnoverRating = '偏高，警惕出货';
  else if (turnoverRate < 0.03) turnoverRating = '偏低，流动性不足';
  else if (turnoverRate >= 0.05 && turnoverRate <= 0.10) turnoverRating = '理想';
  
  return { signal, confidence, turnoverRating };
}

function calculateRecentTrend(prices) {
  const changes = [];
  for (let i = 1; i < prices.length; i++) {
    const change = (prices[i].close - prices[i-1].close) / prices[i-1].close * 100;
    changes.push(change);
  }
  
  const avgChange = changes.reduce((a, b) => a + b, 0) / changes.length;
  const maxChange = Math.max(...changes);
  const minChange = Math.min(...changes);
  
  let trend = '震荡';
  if (avgChange > 1) trend = '强势上涨';
  else if (avgChange < -1) trend = '弱势下跌';
  else if (avgChange > 0) trend = '温和上涨';
  else trend = '温和下跌';
  
  return { trend, avgChange, maxChange, minChange };
}

// ==================== 综合评测 ====================

function evaluateAnfuTech() {
  console.log('📊 一、涨停质量分析\n');
  
  const sealQuality = calculateSealQuality(ANFU_TECH.limitUp);
  const premiumPrediction = predictNextDayPremium(ANFU_TECH.limitUp);
  
  console.log(`涨停时间: ${ANFU_TECH.limitUp.limitUpTime}（${ANFU_TECH.limitUp.type}）`);
  console.log(`封单金额: ${(ANFU_TECH.limitUp.sealAmount / 10000).toFixed(2)}亿`);
  console.log(`封单比例: ${(ANFU_TECH.limitUp.sealRatio * 100).toFixed(2)}%`);
  console.log(`换手率: ${(ANFU_TECH.limitUp.turnover * 100).toFixed(2)}%`);
  console.log(`炸板次数: ${ANFU_TECH.limitUp.brokenTimes}次`);
  console.log(`封单质量评分: ${sealQuality}/100`);
  console.log(`次日高开概率: ${premiumPrediction.probability}%`);
  console.log(`风险等级: ${premiumPrediction.riskLevel}\n`);
  
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  console.log('🐲 二、龙虎榜分析\n');
  
  const dragonAnalysis = analyzeDragonTiger(ANFU_TECH.dragonTiger);
  
  console.log(`买入金额: ${(ANFU_TECH.dragonTiger.buyAmount / 10000).toFixed(2)}亿`);
  console.log(`卖出金额: ${(ANFU_TECH.dragonTiger.sellAmount / 10000).toFixed(2)}亿`);
  console.log(`净买入: ${(ANFU_TECH.dragonTiger.netAmount / 10000).toFixed(2)}亿`);
  console.log(`\n席位分析:`);
  console.log(`  机构: +${(dragonAnalysis.institution / 10000).toFixed(2)}亿`);
  console.log(`  游资: +${(dragonAnalysis.youzi / 10000).toFixed(2)}亿`);
  console.log(`  量化: ${(dragonAnalysis.quant / 10000).toFixed(2)}亿`);
  console.log(`  散户: ${(dragonAnalysis.retail / 10000).toFixed(2)}亿`);
  console.log(`\n主力性质: ${dragonAnalysis.mainForce}`);
  console.log(`情绪判断: ${dragonAnalysis.sentiment}`);
  console.log(`风险等级: ${dragonAnalysis.riskLevel}`);
  console.log(`操作建议: ${dragonAnalysis.suggestion}\n`);
  
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  console.log('💰 三、资金流向分析\n');
  
  const capitalAnalysis = analyzeCapitalFlow(ANFU_TECH.capitalFlow);
  
  console.log(`主力净流入: ${(ANFU_TECH.capitalFlow.mainForce / 10000).toFixed(2)}亿`);
  console.log(`北向净流入: ${(ANFU_TECH.capitalFlow.northBound / 10000).toFixed(2)}亿`);
  console.log(`散户净流入: ${(ANFU_TECH.capitalFlow.retail / 10000).toFixed(2)}亿`);
  console.log(`大单净流入: ${(ANFU_TECH.capitalFlow.largeOrder / 10000).toFixed(2)}亿`);
  console.log(`换手率: ${(ANFU_TECH.capitalFlow.turnoverRate * 100).toFixed(2)}%`);
  console.log(`\n资金信号: ${capitalAnalysis.signal}（置信度${capitalAnalysis.confidence}%）`);
  console.log(`换手评价: ${capitalAnalysis.turnoverRating}\n`);
  
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  console.log('📈 四、近期走势分析\n');
  
  const trendAnalysis = calculateRecentTrend(ANFU_TECH.recentPrices);
  
  console.log(`近5日趋势: ${trendAnalysis.trend}`);
  console.log(`平均涨跌幅: ${trendAnalysis.avgChange.toFixed(2)}%`);
  console.log(`最大涨幅: ${trendAnalysis.maxChange.toFixed(2)}%`);
  console.log(`最大跌幅: ${trendAnalysis.minChange.toFixed(2)}%`);
  console.log(`\n价格走势:`);
  ANFU_TECH.recentPrices.forEach(p => {
    console.log(`  ${p.date}: ¥${p.close.toFixed(2)}`);
  });
  console.log();
  
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  console.log('🎯 五、综合评分与交易建议\n');
  
  // 综合评分
  let totalScore = 50;
  const details = [];
  
  // 涨停质量
  if (sealQuality >= 80) {
    totalScore += 15;
    details.push('✓ 封单质量优秀');
  } else if (sealQuality >= 60) {
    totalScore += 10;
    details.push('✓ 封单质量良好');
  }
  
  // 龙虎榜
  if (dragonAnalysis.sentiment === '强势' && dragonAnalysis.riskLevel !== '高') {
    totalScore += 15;
    details.push('✓ 龙虎榜强势，机构参与');
  }
  
  if (dragonAnalysis.quant < 0) {
    totalScore += 5;
    details.push('✓ 量化资金净流出，减少抛压');
  }
  
  // 资金流向
  if (capitalAnalysis.signal === '强势买入' || capitalAnalysis.signal === '买入') {
    totalScore += 15;
    details.push('✓ 资金大幅流入');
  }
  
  // 趋势
  if (trendAnalysis.trend === '强势上涨') {
    totalScore += 10;
    details.push('✓ 近期走势强势');
  }
  
  // 风险扣分
  if (dragonAnalysis.retail > 3000) {
    totalScore -= 10;
    details.push('✗ 散户资金流入较多');
  }
  
  if (ANFU_TECH.limitUp.turnover > 0.15) {
    totalScore -= 10;
    details.push('✗ 换手率偏高，警惕出货');
  }
  
  totalScore = Math.max(0, Math.min(100, totalScore));
  
  // 评级
  let rating = '观望';
  let position = 0;
  let action = '观望';
  
  if (totalScore >= 80) {
    rating = '强烈推荐';
    position = 0.25;
    action = '积极买入';
  } else if (totalScore >= 65) {
    rating = '推荐';
    position = 0.15;
    action = '买入';
  } else if (totalScore >= 50) {
    rating = '中性';
    position = 0.1;
    action = '轻仓试错';
  } else {
    rating = '回避';
    position = 0;
    action = '观望';
  }
  
  console.log(`综合评分: ${totalScore}/100`);
  console.log(`投资评级: ${rating}`);
  console.log(`操作建议: ${action}`);
  console.log(`建议仓位: ${(position * 100).toFixed(0)}%\n`);
  
  console.log('评分详情:');
  details.forEach(d => console.log(`  ${d}`));
  console.log();
  
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  console.log('📋 六、交易计划\n');
  
  const stopLoss = ANFU_TECH.price * 0.97;
  const targetPrice = ANFU_TECH.price * 1.06;
  
  console.log(`股票: 安孚科技 (603031)`);
  console.log(`策略: 涨停接力`);
  console.log(`参考价格: ¥${ANFU_TECH.price.toFixed(2)}`);
  console.log(`止损价格: ¥${stopLoss.toFixed(2)} (-3%)`);
  console.log(`目标价格: ¥${targetPrice.toFixed(2)} (+6%)`);
  console.log(`持有周期: 1-2天`);
  console.log(`次日开盘: ${premiumPrediction.probability >= 70 ? '预期高开' : '观察开盘情况'}`);
  console.log(`\n买入条件:`);
  console.log(`  • 次日高开3%以内可追`);
  console.log(`  • 低开-2%以内且快速翻红可低吸`);
  console.log(`  • 低开超过-3%放弃`);
  console.log(`\n卖出条件:`);
  console.log(`  • 达到目标价分批卖出`);
  console.log(`  • 跌破止损价立即止损`);
  console.log(`  • 收盘不涨停且走弱离场`);
  console.log();
  
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  console.log('⚠️ 风险提示\n');
  console.log('  • 此为模拟评测，数据为假设值');
  console.log('  • 真实交易请以实际数据为准');
  console.log('  • 股市有风险，投资需谨慎');
  console.log('  • 建议结合实时行情和龙虎榜数据决策');
  console.log();
}

// 运行评测
evaluateAnfuTech();
