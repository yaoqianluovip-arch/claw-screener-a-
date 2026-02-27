/**
 * 涨停监测系统
 * 实时监控首板、连板股票，分析封单质量
 */

import { Stock } from './ashareTickers.js';

export interface LimitUpStock {
  symbol: string;
  name: string;
  price: number;
  limitUpTime: string;      // 涨停时间
  limitUpType: '首板' | '连板' | '炸板' | '回封';
  continuousDays: number;   // 连板天数
  sealAmount: number;       // 封单金额（万元）
  sealRatio: number;        // 封单占流通盘比例
  turnover: number;         // 换手率
  brokenTimes: number;      // 炸板次数
  volumeRatio: number;      // 量比
  industry: string;
  concept?: string[];       // 所属概念
}

export interface LimitUpMonitorConfig {
  minSealAmount: number;    // 最小封单金额（万元）
  minSealRatio: number;     // 最小封单比例
  maxTurnover: number;      // 最大换手率
  monitorTime: string[];    // 监控时间段
}

const DEFAULT_CONFIG: LimitUpMonitorConfig = {
  minSealAmount: 5000,      // 5000万
  minSealRatio: 0.05,       // 5%
  maxTurnover: 0.20,        // 20%
  monitorTime: ['09:30', '10:00', '14:00', '14:50']  // 关键时间点
};

/**
 * 判断涨停类型
 */
export function classifyLimitUp(
  stock: Stock, 
  priceData: any[], 
  continuousDays: number
): LimitUpStock['limitUpType'] {
  if (continuousDays === 1) return '首板';
  if (continuousDays > 1) return '连板';
  return '首板';
}

/**
 * 计算封单质量评分
 * 0-100分，分数越高质量越好
 */
export function calculateSealQuality(limitUp: LimitUpStock): number {
  let score = 50;
  
  // 封单金额评分
  if (limitUp.sealAmount >= 10000) score += 20;
  else if (limitUp.sealAmount >= 5000) score += 15;
  else if (limitUp.sealAmount >= 3000) score += 10;
  else score -= 10;
  
  // 封单比例评分
  if (limitUp.sealRatio >= 0.10) score += 15;
  else if (limitUp.sealRatio >= 0.05) score += 10;
  else if (limitUp.sealRatio >= 0.03) score += 5;
  else score -= 10;
  
  // 涨停时间评分（越早越好）
  const hour = parseInt(limitUp.limitUpTime.split(':')[0]);
  const minute = parseInt(limitUp.limitUpTime.split(':')[1]);
  const timeValue = hour * 60 + minute;
  
  if (timeValue <= 570) score += 15;      // 9:30之前（竞价涨停）
  else if (timeValue <= 600) score += 10; // 10:00之前
  else if (timeValue <= 630) score += 5;  // 10:30之前
  else score -= 5;
  
  // 换手率评分
  if (limitUp.turnover <= 0.05) score += 10;
  else if (limitUp.turnover <= 0.10) score += 5;
  else if (limitUp.turnover >= 0.25) score -= 10;
  
  // 炸板次数扣分
  score -= limitUp.brokenTimes * 10;
  
  return Math.max(0, Math.min(100, score));
}

/**
 * 筛选优质涨停股
 */
export function filterQualityLimitUps(
  limitUps: LimitUpStock[],
  config: LimitUpMonitorConfig = DEFAULT_CONFIG
): LimitUpStock[] {
  return limitUps
    .filter(lu => {
      // 基本条件筛选
      if (lu.sealAmount < config.minSealAmount) return false;
      if (lu.sealRatio < config.minSealRatio) return false;
      if (lu.turnover > config.maxTurnover) return false;
      if (lu.brokenTimes > 1) return false;  // 炸板超过1次排除
      
      return true;
    })
    .map(lu => ({
      ...lu,
      qualityScore: calculateSealQuality(lu)
    }))
    .sort((a, b) => (b as any).qualityScore - (a as any).qualityScore);
}

/**
 * 生成涨停监测报告
 */
export function generateLimitUpReport(limitUps: LimitUpStock[]): string {
  const qualityStocks = filterQualityLimitUps(limitUps);
  
  if (qualityStocks.length === 0) {
    return '📊 今日无优质涨停股\n';
  }
  
  let report = `📈 涨停监测报告 (${new Date().toLocaleDateString()})\n`;
  report += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  
  report += `🔥 优质涨停股 (${qualityStocks.length}只):\n\n`;
  
  qualityStocks.forEach((stock, i) => {
    const score = (stock as any).qualityScore;
    const emoji = score >= 80 ? '✨' : score >= 60 ? '🔥' : '⚡';
    
    report += `${i + 1}. ${emoji} ${stock.name} (${stock.symbol})\n`;
    report += `   类型: ${stock.limitUpType} ${stock.continuousDays > 1 ? stock.continuousDays + '连板' : ''}\n`;
    report += `   涨停时间: ${stock.limitUpTime}\n`;
    report += `   封单: ${(stock.sealAmount / 10000).toFixed(2)}亿 (${(stock.sealRatio * 100).toFixed(2)}%)\n`;
    report += `   换手: ${(stock.turnover * 100).toFixed(2)}% | 炸板: ${stock.brokenTimes}次\n`;
    report += `   质量评分: ${score}/100\n\n`;
  });
  
  // 风险提示
  report += `⚠️ 风险提示:\n`;
  report += `  - 连板股风险较高，谨慎追高\n`;
  report += `  - 关注次日开盘情况，不及预期及时止损\n`;
  report += `  - 炸板次数多的股票次日低开概率大\n`;
  
  return report;
}

/**
 * 预测次日溢价概率
 * 基于历史数据统计
 */
export function predictNextDayPremium(limitUp: LimitUpStock): {
  probability: number;
  expectedReturn: number;
  riskLevel: '高' | '中' | '低';
} {
  let probability = 50;
  let riskLevel: '高' | '中' | '低' = '中';
  
  // 涨停时间因子
  const hour = parseInt(limitUp.limitUpTime.split(':')[0]);
  if (hour <= 9) {
    probability += 15;
    riskLevel = '低';
  } else if (hour <= 10) {
    probability += 10;
  } else if (hour >= 14) {
    probability -= 10;
    riskLevel = '高';
  }
  
  // 封单因子
  if (limitUp.sealAmount >= 10000) {
    probability += 10;
  } else if (limitUp.sealAmount < 3000) {
    probability -= 10;
    riskLevel = '高';
  }
  
  // 连板因子
  if (limitUp.continuousDays >= 3) {
    probability -= 15;
    riskLevel = '高';
  } else if (limitUp.continuousDays === 2) {
    probability -= 5;
  }
  
  // 炸板因子
  if (limitUp.brokenTimes > 0) {
    probability -= 10 * limitUp.brokenTimes;
    riskLevel = '高';
  }
  
  // 预期收益
  const expectedReturn = probability > 60 ? 3 : probability > 50 ? 1.5 : -1;
  
  return {
    probability: Math.max(0, Math.min(100, probability)),
    expectedReturn,
    riskLevel
  };
}

// 模拟数据生成（用于测试）
export function generateMockLimitUpData(): LimitUpStock[] {
  return [
    {
      symbol: '000001.SZ',
      name: '平安银行',
      price: 10.25,
      limitUpTime: '09:35',
      limitUpType: '首板',
      continuousDays: 1,
      sealAmount: 8000,
      sealRatio: 0.08,
      turnover: 0.05,
      brokenTimes: 0,
      volumeRatio: 3.5,
      industry: '银行',
      concept: ['金融', '蓝筹']
    },
    {
      symbol: '002415.SZ',
      name: '海康威视',
      price: 32.80,
      limitUpTime: '10:15',
      limitUpType: '连板',
      continuousDays: 2,
      sealAmount: 12000,
      sealRatio: 0.12,
      turnover: 0.08,
      brokenTimes: 0,
      volumeRatio: 4.2,
      industry: '电子',
      concept: ['安防', '人工智能']
    },
    {
      symbol: '300750.SZ',
      name: '宁德时代',
      price: 185.50,
      limitUpTime: '14:20',
      limitUpType: '首板',
      continuousDays: 1,
      sealAmount: 3000,
      sealRatio: 0.03,
      turnover: 0.15,
      brokenTimes: 1,
      volumeRatio: 2.8,
      industry: '新能源',
      concept: ['锂电池', '储能']
    }
  ];
}

// 测试
if (require.main === module) {
  const mockData = generateMockLimitUpData();
  console.log(generateLimitUpReport(mockData));
  
  console.log('\n📊 次日溢价预测:\n');
  mockData.forEach(stock => {
    const prediction = predictNextDayPremium(stock);
    console.log(`${stock.name}: ${prediction.probability}% 概率高开, 预期收益 ${prediction.expectedReturn}%, 风险${prediction.riskLevel}`);
  });
}
