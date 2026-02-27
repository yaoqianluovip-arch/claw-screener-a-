#!/usr/bin/env bun
/**
 * 超短线策略统一入口
 * 整合涨停监测、龙虎榜、资金流向、情绪指标、事件雷达
 */

import { parseArgs } from 'util';
import { 
  filterQualityLimitUps, 
  predictNextDayPremium,
  generateLimitUpReport,
  LimitUpStock
} from './modules/limitUpMonitor.js';
import { 
  analyzeDragonTiger, 
  generateDragonTigerReport,
  identifySeatType,
  QUANT_SEATS,
  DragonTigerEntry
} from './modules/dragonTiger.js';
import { 
  analyzeCapitalFlow, 
  filterStrongStocks,
  generateCapitalFlowReport,
  CapitalFlow,
  MarketSentiment
} from './modules/capitalFlow.js';
import { 
  analyzeEmotion, 
  isEmotionFreezing,
  isEmotionEuphoria,
  getEmotionStrategy,
  generateEmotionReport,
  MarketEmotion
} from './modules/marketEmotion.js';
import { 
  analyzeEvent, 
  filterHighPriorityEvents,
  generateEventRadarReport,
  generateEventDrivenStrategy,
  MarketEvent
} from './modules/eventRadar.js';

// 策略配置
interface StrategyConfig {
  mode: 'comprehensive' | 'limitup' | 'dragon' | 'capital' | 'emotion' | 'event';
  minConfidence: number;
  maxPositions: number;
  holdingPeriod: number;
  riskLevel: '保守' | '平衡' | '激进';
}

const DEFAULT_CONFIG: StrategyConfig = {
  mode: 'comprehensive',
  minConfidence: 70,
  maxPositions: 5,
  holdingPeriod: 1,
  riskLevel: '平衡'
};

// 超短线选股结果
interface ShortTermPick {
  symbol: string;
  name: string;
  price: number;
  strategy: string;
  confidence: number;
  entryReason: string[];
  riskLevel: '高' | '中' | '低';
  suggestedPosition: number;  // 建议仓位 0-1
  stopLoss: number;           // 止损价
  targetPrice: number;        // 目标价
  holdingPeriod: number;      // 建议持有天数
}

/**
 * 解析命令行参数
 */
function parseOptions(): StrategyConfig {
  const { values } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      mode: { type: 'string', default: DEFAULT_CONFIG.mode },
      'min-confidence': { type: 'string', default: String(DEFAULT_CONFIG.minConfidence) },
      'max-positions': { type: 'string', default: String(DEFAULT_CONFIG.maxPositions) },
      'holding-period': { type: 'string', default: String(DEFAULT_CONFIG.holdingPeriod) },
      risk: { type: 'string', default: DEFAULT_CONFIG.riskLevel }
    },
    strict: false
  });

  return {
    mode: (values.mode as StrategyConfig['mode']) || DEFAULT_CONFIG.mode,
    minConfidence: parseInt(values['min-confidence'] as string) || DEFAULT_CONFIG.minConfidence,
    maxPositions: parseInt(values['max-positions'] as string) || DEFAULT_CONFIG.maxPositions,
    holdingPeriod: parseInt(values['holding-period'] as string) || DEFAULT_CONFIG.holdingPeriod,
    riskLevel: (values.risk as StrategyConfig['riskLevel']) || DEFAULT_CONFIG.riskLevel
  };
}

/**
 * 综合选股策略
 * 整合所有模块的信号
 */
async function runComprehensiveStrategy(config: StrategyConfig): Promise<ShortTermPick[]> {
  console.log('🔥 启动超短线综合选股策略...\n');
  console.log(`配置: 模式=${config.mode} 置信度≥${config.minConfidence}% 最大持仓=${config.maxPositions}只\n`);

  const picks: ShortTermPick[] = [];

  // 1. 获取市场情绪（决定总仓位）
  console.log('📊 分析市场情绪...');
  const emotionData = await fetchEmotionData();
  const emotionAnalysis = analyzeEmotion(emotionData);
  console.log(`  情绪周期: ${emotionAnalysis.phase} (评分: ${emotionAnalysis.score}/100)`);
  console.log(`  操作建议: ${emotionAnalysis.suggestion}\n`);

  // 如果情绪冰点或退潮，降低仓位或空仓
  if (emotionAnalysis.phase === '冰点' || emotionAnalysis.phase === '退潮') {
    console.log('⚠️ 市场情绪极差，建议空仓或极小仓位试错\n');
    if (config.riskLevel === '保守') {
      return [];
    }
  }

  // 2. 涨停股筛选
  console.log('📈 筛选优质涨停股...');
  const limitUpData = await fetchLimitUpData();
  const qualityLimitUps = filterQualityLimitUps(limitUpData);
  console.log(`  发现 ${qualityLimitUps.length} 只优质涨停股\n`);

  for (const stock of qualityLimitUps.slice(0, 10)) {
    const prediction = predictNextDayPremium(stock);
    const score = (stock as any).qualityScore || 70;
    
    if (prediction.probability >= config.minConfidence) {
      picks.push({
        symbol: stock.symbol,
        name: stock.name,
        price: stock.price,
        strategy: '涨停接力',
        confidence: prediction.probability,
        entryReason: [
          `${stock.limitUpType}，封单质量${score}分`,
          `涨停时间: ${stock.limitUpTime}`,
          `封单: ${(stock.sealAmount / 10000).toFixed(2)}亿`,
          `次日高开概率: ${prediction.probability}%`
        ],
        riskLevel: prediction.riskLevel,
        suggestedPosition: prediction.riskLevel === '高' ? 0.1 : 0.2,
        stopLoss: stock.price * 0.97,
        targetPrice: stock.price * 1.05,
        holdingPeriod: 1
      });
    }
  }

  // 3. 龙虎榜分析
  console.log('🐲 分析龙虎榜数据...');
  const dragonTigerData = await fetchDragonTigerData();
  for (const entry of dragonTigerData) {
    const analysis = analyzeDragonTiger(entry);
    
    // 筛选机构+游资共振的标的
    if (analysis.sentiment === '强势' && analysis.riskLevel === '低') {
      const existingPick = picks.find(p => p.symbol === entry.symbol);
      
      if (existingPick) {
        existingPick.confidence = Math.min(95, existingPick.confidence + 10);
        existingPick.entryReason.push(`龙虎榜: ${analysis.mainForce}，${analysis.suggestion}`);
      } else {
        picks.push({
          symbol: entry.symbol,
          name: entry.name,
          price: 0, // 需要获取实时价格
          strategy: '龙虎榜跟随',
          confidence: 75,
          entryReason: [`龙虎榜: ${analysis.mainForce}`, analysis.suggestion],
          riskLevel: analysis.riskLevel,
          suggestedPosition: 0.15,
          stopLoss: 0,
          targetPrice: 0,
          holdingPeriod: 2
        });
      }
    }
  }
  console.log(`  龙虎榜分析完成\n`);

  // 4. 资金流向筛选
  console.log('💰 筛选资金流入股...');
  const { flows, sentiment } = await fetchCapitalFlowData();
  const strongStocks = filterStrongStocks(flows);
  
  for (const flow of strongStocks.slice(0, 5)) {
    const analysis = analyzeCapitalFlow(flow);
    
    if (analysis.signal === '买入' && analysis.confidence >= config.minConfidence) {
      const existingPick = picks.find(p => p.symbol === flow.symbol);
      
      if (existingPick) {
        existingPick.confidence = Math.min(95, existingPick.confidence + 5);
        existingPick.entryReason.push(
          `资金: 主力+${(flow.mainForceFlow / 10000).toFixed(2)}亿 北向+${(flow.northBoundFlow / 10000).toFixed(2)}亿`
        );
      }
    }
  }
  console.log(`  资金流向分析完成\n`);

  // 5. 事件驱动
  console.log('📡 扫描事件雷达...');
  const events = await fetchEventData();
  const eventStrategy = generateEventDrivenStrategy(events);
  
  for (const action of eventStrategy.actions) {
    const existingPick = picks.find(p => p.symbol === action.stock);
    
    if (existingPick && action.action === '买入') {
      existingPick.confidence = Math.min(95, existingPick.confidence + 10);
      existingPick.entryReason.push(`事件驱动: ${eventStrategy.strategy}`);
      existingPick.holdingPeriod = Math.max(existingPick.holdingPeriod, eventStrategy.holdingPeriod);
    }
  }
  console.log(`  事件扫描完成\n`);

  // 排序并限制数量
  const sortedPicks = picks
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, config.maxPositions);

  // 根据风险等级调整仓位
  adjustPositionByRiskLevel(sortedPicks, config.riskLevel);

  return sortedPicks;
}

/**
 * 根据风险等级调整仓位
 */
function adjustPositionByRiskLevel(picks: ShortTermPick[], riskLevel: StrategyConfig['riskLevel']) {
  const multipliers = {
    '保守': 0.5,
    '平衡': 1.0,
    '激进': 1.5
  };
  
  const multiplier = multipliers[riskLevel];
  
  picks.forEach(pick => {
    pick.suggestedPosition = Math.min(0.3, pick.suggestedPosition * multiplier);
  });
}

/**
 * 生成交易计划
 */
function generateTradingPlan(picks: ShortTermPick[], config: StrategyConfig): string {
  if (picks.length === 0) {
    return '📋 今日无符合条件的超短线标的\n建议: 空仓观望，等待机会\n';
  }

  let plan = `📋 超短线交易计划 (${new Date().toLocaleDateString()})\n`;
  plan += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  
  plan += `⚙️ 策略配置: ${config.riskLevel}型 | 持仓≤${config.maxPositions}只 | 持有${config.holdingPeriod}天\n\n`;
  
  plan += `🎯 入选标的 (${picks.length}只):\n\n`;
  
  picks.forEach((pick, i) => {
    const emoji = pick.confidence >= 80 ? '✨' : pick.confidence >= 70 ? '🔥' : '⚡';
    const riskEmoji = pick.riskLevel === '高' ? '🔴' : pick.riskLevel === '中' ? '🟡' : '🟢';
    
    plan += `${i + 1}. ${emoji} ${pick.name} (${pick.symbol})\n`;
    plan += `   策略: ${pick.strategy} | 置信度: ${pick.confidence}% ${riskEmoji}\n`;
    plan += `   建议仓位: ${(pick.suggestedPosition * 100).toFixed(0)}%\n`;
    
    if (pick.price > 0) {
      plan += `   参考价: ¥${pick.price.toFixed(2)}\n`;
      plan += `   止损: ¥${pick.stopLoss.toFixed(2)} | 目标: ¥${pick.targetPrice.toFixed(2)}\n`;
    }
    
    plan += `   持有: ${pick.holdingPeriod}天\n`;
    plan += `   理由:\n`;
    pick.entryReason.forEach(reason => {
      plan += `     • ${reason}\n`;
    });
    plan += '\n';
  });
  
  // 风险提示
  plan += `⚠️ 风险控制:\n`;
  plan += `  • 单只仓位不超过30%\n`;
  plan += `  • 总仓位不超过80%\n`;
  plan += `  • 严格止损，跌破止损价立即离场\n`;
  plan += `  • 次日不及预期果断离场\n`;
  
  return plan;
}

/**
 * 数据获取函数（模拟）
 */
async function fetchEmotionData(): Promise<MarketEmotion> {
  // 实际实现中从API获取
  return {
    date: new Date().toISOString().split('T')[0],
    limitUpCount: 45,
    limitDownCount: 8,
    upCount: 2850,
    downCount: 1980,
    flatCount: 302,
    continuousBoards: { height: 5, stocks: ['603XXX'] },
    firstBoards: 32,
    brokenBoards: 12,
    yesterdayLimitUpPerformance: { avgChange: 1.85, positiveRatio: 0.65 }
  };
}

async function fetchLimitUpData(): Promise<LimitUpStock[]> {
  // 实际实现中从API获取
  return [
    {
      symbol: '002415.SZ',
      name: '海康威视',
      price: 32.80,
      limitUpTime: '09:35',
      limitUpType: '首板',
      continuousDays: 1,
      sealAmount: 8500,
      sealRatio: 0.08,
      turnover: 0.06,
      brokenTimes: 0,
      volumeRatio: 3.5,
      industry: '电子'
    },
    {
      symbol: '600519.SH',
      name: '贵州茅台',
      price: 1688.00,
      limitUpTime: '10:15',
      limitUpType: '首板',
      continuousDays: 1,
      sealAmount: 12000,
      sealRatio: 0.05,
      turnover: 0.03,
      brokenTimes: 0,
      volumeRatio: 2.8,
      industry: '白酒'
    }
  ];
}

async function fetchDragonTigerData(): Promise<DragonTigerEntry[]> {
  // 实际实现中从API获取
  return [];
}

async function fetchCapitalFlowData(): Promise<{ flows: CapitalFlow[]; sentiment: MarketSentiment }> {
  // 实际实现中从API获取
  return {
    flows: [],
    sentiment: {
      date: new Date().toISOString().split('T')[0],
      northBoundTotal: 852000,
      mainForceTotal: -1250000,
      limitUpCount: 45,
      limitDownCount: 8,
      upCount: 2850,
      downCount: 1980,
      totalTurnover: 12580
    }
  };
}

async function fetchEventData(): Promise<MarketEvent[]> {
  // 实际实现中从API获取
  return [];
}

/**
 * 主函数
 */
async function main() {
  const config = parseOptions();
  
  console.log('╔════════════════════════════════════════╗');
  console.log('║     超短线策略系统 v1.0                ║');
  console.log('╚════════════════════════════════════════╝\n');

  try {
    const picks = await runComprehensiveStrategy(config);
    const plan = generateTradingPlan(picks, config);
    console.log(plan);
    
    // 保存结果
    await Bun.write('shortterm_picks.json', JSON.stringify(picks, null, 2));
    console.log('💾 结果已保存至 shortterm_picks.json\n');
    
  } catch (error) {
    console.error('❌ 策略执行失败:', error);
    process.exit(1);
  }
}

// 运行
main();
