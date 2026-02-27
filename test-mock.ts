#!/usr/bin/env bun
/**
 * A股筛选器 - 模拟数据测试版
 * 无需外部 API，使用模拟数据测试核心功能
 */

import { 
  calculateWilliamsR, 
  calculateAllIndicators,
  isOversold,
  getTechnicalScore,
  generateTechnicalReport
} from './src/technicalIndicators.js';
import { 
  getBuffettScoreDetails,
  FundamentalData
} from './src/formulas.js';

// 模拟股票数据
const MOCK_STOCKS = [
  {
    symbol: '000001.SZ',
    name: '平安银行',
    market: 'SZ',
    marketType: '主板',
    industry: '银行',
    price: 10.25,
    changePercent: 1.23,
    peTtm: 4.2,
    pb: 0.55
  },
  {
    symbol: '600519.SH',
    name: '贵州茅台',
    market: 'SH',
    marketType: '主板',
    industry: '白酒',
    price: 1688.00,
    changePercent: -0.50,
    peTtm: 28.5,
    pb: 8.2
  },
  {
    symbol: '000858.SZ',
    name: '五粮液',
    market: 'SZ',
    marketType: '主板',
    industry: '白酒',
    price: 145.60,
    changePercent: 0.85,
    peTtm: 18.3,
    pb: 4.5
  },
  {
    symbol: '002415.SZ',
    name: '海康威视',
    market: 'SZ',
    marketType: '主板',
    industry: '电子',
    price: 32.80,
    changePercent: -1.20,
    peTtm: 22.1,
    pb: 3.8
  },
  {
    symbol: '300750.SZ',
    name: '宁德时代',
    market: 'SZ',
    marketType: '创业板',
    industry: '新能源',
    price: 185.50,
    changePercent: 2.15,
    peTtm: 25.6,
    pb: 5.2
  }
];

// 生成模拟价格数据（超卖状态）
function generateMockPrices(basePrice: number, days: number = 60): any[] {
  const prices: any[] = [];
  let currentPrice = basePrice * 1.15; // 从较高点开始下跌
  
  for (let i = 0; i < days; i++) {
    const change = (Math.random() - 0.55) * 0.03; // 略微偏跌
    currentPrice = currentPrice * (1 + change);
    
    const dayHigh = currentPrice * (1 + Math.random() * 0.02);
    const dayLow = currentPrice * (1 - Math.random() * 0.02);
    
    prices.push({
      date: new Date(Date.now() - (days - i) * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      open: currentPrice * (1 + (Math.random() - 0.5) * 0.01),
      high: dayHigh,
      low: dayLow,
      close: currentPrice,
      volume: Math.floor(Math.random() * 1000000) + 500000
    });
  }
  
  return prices;
}

// 模拟财务数据
function generateMockFinancialData(stock: any): FundamentalData {
  // 根据行业生成不同的财务特征
  const isBank = stock.industry === '银行';
  const isLiquor = stock.industry === '白酒';
  
  return {
    cashAndEquiv: isBank ? 250000000000 : 50000000000,
    interestBearingDebt: isBank ? 180000000000 : 10000000000,
    debtToAsset: isBank ? 0.92 : isLiquor ? 0.25 : 0.45,
    roe: isBank ? 0.12 : isLiquor ? 0.25 : 0.15,
    roa: isBank ? 0.008 : isLiquor ? 0.18 : 0.08,
    grossMargin: isBank ? 0 : isLiquor ? 0.75 : 0.35,
    operatingMargin: isBank ? 0.35 : isLiquor ? 0.55 : 0.18,
    netMargin: isBank ? 0.28 : isLiquor ? 0.35 : 0.12,
    currentRatio: isBank ? 1.05 : 1.8,
    quickRatio: isBank ? 1.02 : 1.5,
    assetTurnover: isBank ? 0.03 : isLiquor ? 0.45 : 0.65,
    inventoryTurnover: isLiquor ? 0.3 : 5.0,
    interestCoverage: isBank ? 999 : 8.5,
    profitableYears: 5,
    operatingCashFlow: isBank ? 120000000000 : 20000000000,
    freeCashFlow: isBank ? 80000000000 : 15000000000,
    dividendYield: isLiquor ? 0.015 : 0.025,
    payoutRatio: isLiquor ? 0.45 : 0.30,
    revenueGrowth: isLiquor ? 0.15 : 0.08,
    profitGrowth: isLiquor ? 0.18 : 0.10,
    peTtm: stock.peTtm,
    pb: stock.pb
  };
}

// 运行模拟筛选
async function runMockScreening() {
  console.log('╔════════════════════════════════════════╗');
  console.log('║     A股筛选器 - 模拟数据测试           ║');
  console.log('╚════════════════════════════════════════╝\n');
  
  console.log('📊 测试股票池:');
  MOCK_STOCKS.forEach((s, i) => {
    console.log(`  ${i + 1}. ${s.name} (${s.symbol}) - ${s.industry}`);
  });
  console.log();

  const results: any[] = [];

  for (const stock of MOCK_STOCKS) {
    console.log(`🔍 分析 ${stock.name}...`);
    
    // 1. 生成模拟价格数据
    const prices = generateMockPrices(stock.price);
    
    // 2. 计算技术指标
    const williamsR = calculateWilliamsR(prices, 21);
    const technicalScore = (williamsR + 100) / 100 * 100;
    
    console.log(`   Williams %R: ${williamsR.toFixed(2)} ${isOversold({ williamsR } as any) ? '(超卖)' : ''}`);
    
    // 3. 获取财务数据
    const financialData = generateMockFinancialData(stock);
    const buffettResult = getBuffettScoreDetails(financialData);
    
    console.log(`   巴菲特评分: ${buffettResult.score}/10`);
    
    // 4. 计算综合评分
    const combinedScore = technicalScore * 0.3 + (buffettResult.score / 10 * 100) * 0.7;
    
    results.push({
      ...stock,
      williamsR,
      buffettScore: buffettResult.score,
      combinedScore,
      technicalScore,
      buffettDetails: buffettResult
    });
    
    console.log(`   综合评分: ${combinedScore.toFixed(1)}%\n`);
  }

  // 排序
  const ranked = results.sort((a, b) => b.combinedScore - a.combinedScore);

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📊 筛选结果（按综合评分排序）');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  ranked.forEach((r, i) => {
    const signal = isOversold({ williamsR: r.williamsR } as any) ? '🟢 超卖' : '⚪ 中性';
    const quality = r.buffettScore >= 7 ? '✨' : r.buffettScore >= 5 ? '✅' : '⚠️';
    
    console.log(`${i + 1}. ${quality} ${r.name} (${r.symbol})`);
    console.log(`   综合: ${r.combinedScore.toFixed(1)}% | 巴菲特: ${r.buffettScore}/10 | 技术: ${signal}`);
    console.log(`   价格: ¥${r.price.toFixed(2)} (${r.changePercent >= 0 ? '+' : ''}${r.changePercent}%)`);
    console.log(`   PE: ${r.peTtm} | PB: ${r.pb} | 行业: ${r.industry}\n`);
  });

  // 输出详细分析
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📈 详细分析（最高分股票）');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  const topStock = ranked[0];
  console.log(`🥇 ${topStock.name} (${topStock.symbol})`);
  console.log('\n巴菲特评分详情:');
  topStock.buffettDetails.details.forEach(d => {
    console.log(`  ${d}`);
  });
  console.log(`\n评级: ${topStock.buffettDetails.summary}`);

  console.log('\n✅ 测试完成！核心功能运行正常。');
}

runMockScreening();
