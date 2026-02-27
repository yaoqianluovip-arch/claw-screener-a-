#!/usr/bin/env node
/**
 * A股超短线策略 - 完整模拟版
 * 无需外部API，使用模拟数据演示所有功能
 */

console.log('╔════════════════════════════════════════════════════════════╗');
console.log('║     A股超短线策略系统 v1.0 - 模拟数据版                    ║');
console.log('╚════════════════════════════════════════════════════════════╝\n');

// ==================== 模拟数据 ====================

const MOCK_STOCKS = [
  { symbol: '002415.SZ', name: '海康威视', industry: '电子', price: 32.80, peTtm: 22.1, pb: 3.8, marketCap: 3000 },
  { symbol: '000001.SZ', name: '平安银行', industry: '银行', price: 10.25, peTtm: 4.2, pb: 0.55, marketCap: 2000 },
  { symbol: '600519.SH', name: '贵州茅台', industry: '白酒', price: 1688.00, peTtm: 28.5, pb: 8.2, marketCap: 21000 },
  { symbol: '300750.SZ', name: '宁德时代', industry: '新能源', price: 185.50, peTtm: 25.6, pb: 5.2, marketCap: 8000 },
  { symbol: '000858.SZ', name: '五粮液', industry: '白酒', price: 145.60, peTtm: 18.3, pb: 4.5, marketCap: 5600 },
  { symbol: '002594.SZ', name: '比亚迪', industry: '汽车', price: 268.50, peTtm: 32.1, pb: 6.8, marketCap: 7800 },
  { symbol: '603259.SH', name: '药明康德', industry: '医药', price: 78.30, peTtm: 35.2, pb: 4.2, marketCap: 2300 },
  { symbol: '300059.SZ', name: '东方财富', industry: '券商', price: 18.65, peTtm: 28.5, pb: 3.8, marketCap: 2900 }
];

const MOCK_LIMIT_UPS = [
  { symbol: '002415.SZ', name: '海康威视', price: 32.80, limitUpTime: '09:35', type: '首板', sealAmount: 8500, sealRatio: 0.08, turnover: 0.06, brokenTimes: 0, industry: '电子', concept: ['安防', '人工智能'] },
  { symbol: '000001.SZ', name: '平安银行', price: 10.25, limitUpTime: '09:42', type: '首板', sealAmount: 12000, sealRatio: 0.12, turnover: 0.05, brokenTimes: 0, industry: '银行', concept: ['金融', '蓝筹'] },
  { symbol: '300750.SZ', name: '宁德时代', price: 185.50, limitUpTime: '10:15', type: '首板', sealAmount: 15000, sealRatio: 0.06, turnover: 0.08, brokenTimes: 0, industry: '新能源', concept: ['锂电池', '储能'] },
  { symbol: '002594.SZ', name: '比亚迪', price: 268.50, limitUpTime: '10:28', type: '连板', continuousDays: 2, sealAmount: 6800, sealRatio: 0.04, turnover: 0.12, brokenTimes: 1, industry: '汽车', concept: ['新能源汽车', '比亚迪概念'] },
  { symbol: '300059.SZ', name: '东方财富', price: 18.65, limitUpTime: '14:20', type: '首板', sealAmount: 3200, sealRatio: 0.03, turnover: 0.18, brokenTimes: 2, industry: '券商', concept: ['券商', '互联网金融'] }
];

const MOCK_DRAGON_TIGER = [
  { symbol: '002415.SZ', name: '海康威视', buyAmount: 52000, sellAmount: 28000, netAmount: 24000, seats: [
    { name: '机构专用', type: '机构', net: 15000 },
    { name: '机构专用', type: '机构', net: 12000 },
    { name: '国泰君安南京太平南路', type: '游资', net: 6000 },
    { name: '中金上海分公司', type: '量化', net: -3000 },
    { name: '东财拉萨团结路', type: '散户', net: -6000 }
  ]},
  { symbol: '000001.SZ', name: '平安银行', buyAmount: 38000, sellAmount: 15000, netAmount: 23000, seats: [
    { name: '机构专用', type: '机构', net: 18000 },
    { name: '银河绍兴', type: '游资', net: 8000 },
    { name: '华泰总部', type: '量化', net: -3000 }
  ]}
];

const MOCK_CAPITAL_FLOW = [
  { symbol: '002415.SZ', name: '海康威视', mainForce: 28500, northBound: 12500, retail: -12000, turnover: 0.065 },
  { symbol: '000001.SZ', name: '平安银行', mainForce: 18200, northBound: 15200, retail: 8500, turnover: 0.032 },
  { symbol: '300750.SZ', name: '宁德时代', mainForce: -8500, northBound: 18200, retail: 15200, turnover: 0.085 },
  { symbol: '600519.SH', name: '贵州茅台', mainForce: 12500, northBound: 28500, retail: -5000, turnover: 0.028 },
  { symbol: '002594.SZ', name: '比亚迪', mainForce: 15200, northBound: 8200, retail: 3500, turnover: 0.095 }
];

const MARKET_EMOTION = {
  date: '2026-02-27',
  limitUp: 45,
  limitDown: 8,
  up: 2850,
  down: 1980,
  continuousHeight: 5,
  firstBoards: 32,
  brokenBoards: 12,
  yesterdayLimitUpAvg: 1.85,
  yesterdayLimitUpPositiveRatio: 0.65
};

// ==================== 核心算法 ====================

function calculateWilliamsR(prices) {
  const highest = Math.max(...prices.map(p => p.high));
  const lowest = Math.min(...prices.map(p => p.low));
  const current = prices[prices.length - 1].close;
  return ((highest - current) / (highest - lowest)) * -100;
}

function calculateSealQuality(stock) {
  let score = 50;
  if (stock.sealAmount >= 10000) score += 20;
  else if (stock.sealAmount >= 5000) score += 15;
  else if (stock.sealAmount >= 3000) score += 10;
  else score -= 10;
  
  if (stock.sealRatio >= 0.10) score += 15;
  else if (stock.sealRatio >= 0.05) score += 10;
  else score -= 10;
  
  const hour = parseInt(stock.limitUpTime.split(':')[0]);
  if (hour <= 9) score += 15;
  else if (hour <= 10) score += 10;
  else score -= 5;
  
  if (stock.turnover <= 0.05) score += 10;
  else if (stock.turnover >= 0.25) score -= 10;
  
  score -= stock.brokenTimes * 10;
  
  return Math.max(0, Math.min(100, score));
}

function predictNextDayPremium(stock) {
  let probability = 50;
  let riskLevel = '中';
  
  const hour = parseInt(stock.limitUpTime.split(':')[0]);
  if (hour <= 9) { probability += 15; riskLevel = '低'; }
  else if (hour <= 10) probability += 10;
  else if (hour >= 14) { probability -= 10; riskLevel = '高'; }
  
  if (stock.sealAmount >= 10000) probability += 10;
  else if (stock.sealAmount < 3000) { probability -= 10; riskLevel = '高'; }
  
  if (stock.continuousDays >= 3) { probability -= 15; riskLevel = '高'; }
  if (stock.brokenTimes > 0) { probability -= 10 * stock.brokenTimes; riskLevel = '高'; }
  
  return { probability: Math.max(0, Math.min(100, probability)), riskLevel };
}

function analyzeDragonTiger(entry) {
  const institution = entry.seats.filter(s => s.type === '机构').reduce((sum, s) => sum + s.net, 0);
  const youzi = entry.seats.filter(s => s.type === '游资').reduce((sum, s) => sum + s.net, 0);
  const quant = entry.seats.filter(s => s.type === '量化').reduce((sum, s) => sum + s.net, 0);
  const retail = entry.seats.filter(s => s.type === '散户').reduce((sum, s) => sum + s.net, 0);
  
  let mainForce = '混合';
  if (institution > 5000 && institution > youzi) mainForce = '机构主导';
  else if (youzi > 5000) mainForce = '游资主导';
  else if (quant > 3000) mainForce = '量化参与';
  
  let sentiment = entry.netAmount > 10000 && institution > 0 ? '强势' : entry.netAmount < -5000 || retail > 5000 ? '弱势' : '中性';
  let riskLevel = quant > 5000 || retail > 5000 ? '高' : institution > 8000 ? '低' : '中';
  let suggestion = sentiment === '强势' && riskLevel === '低' ? '可关注，次日低吸' : riskLevel === '高' ? '回避，量化或散户主导' : '观望';
  
  return { mainForce, sentiment, riskLevel, suggestion, institution, youzi, quant, retail };
}

function analyzeEmotion(emotion) {
  let score = 50;
  
  if (emotion.limitUp >= 80) score += 20;
  else if (emotion.limitUp <= 20) score -= 15;
  
  if (emotion.limitDown >= 30) score -= 25;
  else if (emotion.limitDown <= 3) score += 5;
  
  const upRatio = emotion.up / (emotion.up + emotion.down);
  if (upRatio >= 0.7) score += 15;
  else if (upRatio <= 0.3) score -= 15;
  
  if (emotion.continuousHeight >= 7) score += 10;
  else if (emotion.continuousHeight <= 2) score -= 10;
  
  const brokenRate = emotion.brokenBoards / (emotion.limitUp + emotion.brokenBoards);
  if (brokenRate >= 0.4) score -= 15;
  else if (brokenRate <= 0.15) score += 5;
  
  if (emotion.yesterdayLimitUpAvg >= 3) score += 10;
  else if (emotion.yesterdayLimitUpAvg <= -1) score -= 10;
  
  let phase = score <= 25 ? '冰点' : score <= 40 ? '退潮' : score >= 75 ? '高潮' : score >= 60 ? '主升' : '试错';
  let suggestion = phase === '冰点' ? '空仓' : phase === '退潮' ? '紧急避险' : phase === '高潮' ? '逢高减仓' : phase === '主升' ? '积极参与' : '轻仓试错';
  let riskLevel = score <= 40 || score >= 75 ? '高' : '中';
  
  return { phase, score: Math.max(0, Math.min(100, score)), suggestion, riskLevel };
}

// ==================== 策略执行 ====================

function runShortTermStrategy() {
  console.log('📊 步骤1: 分析市场情绪...');
  const emotion = analyzeEmotion(MARKET_EMOTION);
  console.log(`  情绪周期: ${emotion.phase} (评分: ${emotion.score}/100)`);
  console.log(`  操作建议: ${emotion.suggestion}`);
  console.log(`  风险等级: ${emotion.riskLevel}\n`);
  
  if (emotion.phase === '冰点' || emotion.phase === '退潮') {
    console.log('⚠️  市场情绪极差，建议空仓或极小仓位试错\n');
  }
  
  console.log('📈 步骤2: 筛选优质涨停股...');
  const limitUpPicks = MOCK_LIMIT_UPS.map(stock => {
    const quality = calculateSealQuality(stock);
    const prediction = predictNextDayPremium(stock);
    return { ...stock, quality, prediction };
  }).filter(s => s.prediction.probability >= 70).sort((a, b) => b.prediction.probability - a.prediction.probability);
  
  console.log(`  发现 ${limitUpPicks.length} 只优质涨停股\n`);
  
  console.log('🐲 步骤3: 分析龙虎榜...');
  const dragonPicks = MOCK_DRAGON_TIGER.map(entry => {
    const analysis = analyzeDragonTiger(entry);
    return { ...entry, analysis };
  }).filter(e => e.analysis.sentiment === '强势' && e.analysis.riskLevel !== '高');
  console.log(`  龙虎榜强势标的: ${dragonPicks.length}只\n`);
  
  console.log('💰 步骤4: 筛选资金流入股...');
  const capitalPicks = MOCK_CAPITAL_FLOW
    .filter(f => f.mainForce > 5000 && f.northBound > 5000)
    .sort((a, b) => (b.mainForce + b.northBound * 2) - (a.mainForce + a.northBound * 2));
  console.log(`  资金流入强势股: ${capitalPicks.length}只\n`);
  
  // 综合选股
  const allPicks = [];
  
  limitUpPicks.forEach(pick => {
    allPicks.push({
      symbol: pick.symbol,
      name: pick.name,
      price: pick.price,
      strategy: '涨停接力',
      confidence: pick.prediction.probability,
      entryReason: [
        `${pick.type}${pick.continuousDays ? pick.continuousDays + '连板' : ''}`,
        `封单质量: ${pick.quality}分`,
        `涨停时间: ${pick.limitUpTime}`,
        `封单: ${(pick.sealAmount / 10000).toFixed(2)}亿`,
        `次日高开概率: ${pick.prediction.probability}%`
      ],
      riskLevel: pick.prediction.riskLevel,
      suggestedPosition: pick.prediction.riskLevel === '高' ? 0.1 : 0.2,
      stopLoss: pick.price * 0.97,
      targetPrice: pick.price * 1.05,
      holdingPeriod: 1
    });
  });
  
  dragonPicks.forEach(pick => {
    const existing = allPicks.find(p => p.symbol === pick.symbol);
    if (existing) {
      existing.confidence = Math.min(95, existing.confidence + 10);
      existing.entryReason.push(`龙虎榜: ${pick.analysis.mainForce}`);
    }
  });
  
  capitalPicks.forEach(pick => {
    const existing = allPicks.find(p => p.symbol === pick.symbol);
    if (existing) {
      existing.confidence = Math.min(95, existing.confidence + 5);
      existing.entryReason.push(`资金: 主力+${(pick.mainForce / 10000).toFixed(2)}亿 北向+${(pick.northBound / 10000).toFixed(2)}亿`);
    }
  });
  
  const sortedPicks = allPicks.sort((a, b) => b.confidence - a.confidence).slice(0, 5);
  
  // 输出交易计划
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📋 超短线交易计划');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  console.log(`⚙️  策略配置: 平衡型 | 持仓≤5只 | 持有1天\n`);
  
  console.log(`🎯 入选标的 (${sortedPicks.length}只):\n`);
  
  sortedPicks.forEach((pick, i) => {
    const emoji = pick.confidence >= 80 ? '✨' : pick.confidence >= 70 ? '🔥' : '⚡';
    const riskEmoji = pick.riskLevel === '高' ? '🔴' : pick.riskLevel === '中' ? '🟡' : '🟢';
    
    console.log(`${i + 1}. ${emoji} ${pick.name} (${pick.symbol})`);
    console.log(`   策略: ${pick.strategy} | 置信度: ${pick.confidence}% ${riskEmoji}`);
    console.log(`   建议仓位: ${(pick.suggestedPosition * 100).toFixed(0)}%`);
    console.log(`   参考价: ¥${pick.price.toFixed(2)}`);
    console.log(`   止损: ¥${pick.stopLoss.toFixed(2)} | 目标: ¥${pick.targetPrice.toFixed(2)}`);
    console.log(`   持有: ${pick.holdingPeriod}天`);
    console.log(`   理由:`);
    pick.entryReason.forEach(reason => console.log(`     • ${reason}`));
    console.log();
  });
  
  console.log('⚠️  风险控制:');
  console.log('  • 单只仓位不超过30%');
  console.log('  • 总仓位不超过80%');
  console.log('  • 严格止损，跌破止损价立即离场');
  console.log('  • 次日不及预期果断离场');
  console.log();
  
  console.log('💡 提示:');
  console.log('  这是模拟数据版本，用于功能演示。');
  console.log('  如需真实数据，请配置 Tushare Token 或 AKShare。');
  console.log();
}

// 运行
runShortTermStrategy();
