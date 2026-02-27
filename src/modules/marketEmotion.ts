/**
 * 市场情绪指标系统
 * 涨停家数、连板高度、涨跌比、冰点/高潮判断
 */

export interface MarketEmotion {
  date: string;
  limitUpCount: number;        // 涨停家数
  limitDownCount: number;      // 跌停家数
  upCount: number;             // 上涨家数
  downCount: number;           // 下跌家数
  flatCount: number;           // 平盘家数
  continuousBoards: {          // 连板数据
    height: number;            // 最高连板数
    stocks: string[];          // 连板股票
  };
  firstBoards: number;         // 首板数量
  brokenBoards: number;        // 炸板数量
  yesterdayLimitUpPerformance: {
    avgChange: number;         // 昨日涨停股今日平均涨幅
    positiveRatio: number;     // 正收益比例
  };
}

export interface EmotionAnalysis {
  phase: '冰点' | '试错' | '主升' | '高潮' | '退潮';
  score: number;               // 情绪分数 0-100
  suggestion: '空仓' | '轻仓试错' | '积极参与' | '逢高减仓' | '紧急避险';
  riskLevel: '极高' | '高' | '中' | '低';
  keySignals: string[];
}

/**
 * 分析市场情绪周期
 */
export function analyzeEmotion(emotion: MarketEmotion): EmotionAnalysis {
  let score = 50;
  const signals: string[] = [];
  
  // 1. 涨跌停家数分析
  if (emotion.limitUpCount >= 80) {
    score += 20;
    signals.push('涨停家数超80，情绪高涨');
  } else if (emotion.limitUpCount >= 50) {
    score += 10;
  } else if (emotion.limitUpCount <= 20) {
    score -= 15;
    signals.push('涨停家数不足20，情绪低迷');
  }
  
  if (emotion.limitDownCount >= 30) {
    score -= 25;
    signals.push('跌停家数超30，恐慌情绪');
  } else if (emotion.limitDownCount >= 10) {
    score -= 10;
    signals.push('跌停家数较多，谨慎');
  } else if (emotion.limitDownCount <= 3) {
    score += 5;
  }
  
  // 2. 涨跌比分析
  const totalStocks = emotion.upCount + emotion.downCount + emotion.flatCount;
  const upRatio = emotion.upCount / totalStocks;
  
  if (upRatio >= 0.7) {
    score += 15;
    signals.push('上涨家数超70%，普涨格局');
  } else if (upRatio >= 0.6) {
    score += 10;
  } else if (upRatio <= 0.3) {
    score -= 15;
    signals.push('上涨家数不足30%，普跌格局');
  } else if (upRatio <= 0.4) {
    score -= 10;
  }
  
  // 3. 连板高度分析
  if (emotion.continuousBoards.height >= 7) {
    score += 10;
    signals.push(`最高连板${emotion.continuousBoards.height}板，龙头强势`);
  } else if (emotion.continuousBoards.height >= 5) {
    score += 5;
  } else if (emotion.continuousBoards.height <= 2) {
    score -= 10;
    signals.push('连板高度压制，情绪低迷');
  }
  
  // 4. 炸板率分析
  const totalBoards = emotion.limitUpCount + emotion.brokenBoards;
  const brokenRate = totalBoards > 0 ? emotion.brokenBoards / totalBoards : 0;
  
  if (brokenRate >= 0.4) {
    score -= 15;
    signals.push('炸板率超40%，封板质量差');
  } else if (brokenRate >= 0.3) {
    score -= 10;
  } else if (brokenRate <= 0.15) {
    score += 5;
  }
  
  // 5. 昨日涨停表现
  if (emotion.yesterdayLimitUpPerformance.avgChange >= 3) {
    score += 10;
    signals.push('昨日涨停股溢价高，接力情绪好');
  } else if (emotion.yesterdayLimitUpPerformance.avgChange <= -1) {
    score -= 10;
    signals.push('昨日涨停股无溢价，打板风险大');
  }
  
  if (emotion.yesterdayLimitUpPerformance.positiveRatio >= 0.7) {
    score += 5;
  } else if (emotion.yesterdayLimitUpPerformance.positiveRatio <= 0.4) {
    score -= 5;
  }
  
  // 确定情绪周期
  let phase: EmotionAnalysis['phase'] = '试错';
  let suggestion: EmotionAnalysis['suggestion'] = '轻仓试错';
  let riskLevel: EmotionAnalysis['riskLevel'] = '中';
  
  if (score <= 25) {
    phase = '冰点';
    suggestion = '空仓';
    riskLevel = '极高';
  } else if (score <= 40) {
    phase = '退潮';
    suggestion = '紧急避险';
    riskLevel = '高';
  } else if (score >= 75) {
    phase = '高潮';
    suggestion = '逢高减仓';
    riskLevel = '高';
  } else if (score >= 60) {
    phase = '主升';
    suggestion = '积极参与';
    riskLevel = '中';
  }
  
  return {
    phase,
    score: Math.max(0, Math.min(100, score)),
    suggestion,
    riskLevel,
    keySignals: signals
  };
}

/**
 * 判断情绪冰点（抄底机会）
 */
export function isEmotionFreezing(emotion: MarketEmotion): boolean {
  return (
    emotion.limitUpCount <= 15 &&
    emotion.limitDownCount >= 20 &&
    emotion.continuousBoards.height <= 3
  );
}

/**
 * 判断情绪高潮（减仓信号）
 */
export function isEmotionEuphoria(emotion: MarketEmotion): boolean {
  const upRatio = emotion.upCount / (emotion.upCount + emotion.downCount);
  return (
    emotion.limitUpCount >= 100 &&
    upRatio >= 0.8 &&
    emotion.continuousBoards.height >= 8
  );
}

/**
 * 生成情绪分析报告
 */
export function generateEmotionReport(emotion: MarketEmotion): string {
  const analysis = analyzeEmotion(emotion);
  
  let report = `🎭 市场情绪分析报告 (${emotion.date})\n`;
  report += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  
  report += `📊 情绪周期: ${analysis.phase} (评分: ${analysis.score}/100)\n`;
  report += `💡 操作建议: ${analysis.suggestion}\n`;
  report += `⚠️ 风险等级: ${analysis.riskLevel}\n\n`;
  
  report += `📈 市场数据:\n`;
  report += `  涨停: ${emotion.limitUpCount}家 | 跌停: ${emotion.limitDownCount}家\n`;
  report += `  上涨: ${emotion.upCount}家 | 下跌: ${emotion.downCount}家\n`;
  report += `  首板: ${emotion.firstBoards}家 | 炸板: ${emotion.brokenBoards}家\n`;
  report += `  最高连板: ${emotion.continuousBoards.height}板\n`;
  report += `  昨日涨停表现: ${emotion.yesterdayLimitUpPerformance.avgChange.toFixed(2)}% (正收益${(emotion.yesterdayLimitUpPerformance.positiveRatio * 100).toFixed(0)}%)\n\n`;
  
  if (analysis.keySignals.length > 0) {
    report += `🔍 关键信号:\n`;
    analysis.keySignals.forEach(signal => {
      report += `  • ${signal}\n`;
    });
    report += '\n';
  }
  
  // 特殊提示
  if (isEmotionFreezing(emotion)) {
    report += `🧊 情绪冰点提示:\n`;
    report += `  市场极度低迷，可能是抄底机会\n`;
    report += `  关注近5日有涨停的强势股回调\n`;
    report += `  建议仓位: 20%-30%\n`;
  } else if (isEmotionEuphoria(emotion)) {
    report += `🔥 情绪高潮提示:\n`;
    report += `  市场过热，注意风险\n`;
    report += `  建议逢高减仓，保留利润\n`;
    report += `  建议仓位: 降至50%以下\n`;
  }
  
  return report;
}

/**
 * 情绪周期轮动策略
 */
export function getEmotionStrategy(emotion: MarketEmotion): {
  strategy: string;
  targetStocks: string[];
  position: number;
} {
  const analysis = analyzeEmotion(emotion);
  
  switch (analysis.phase) {
    case '冰点':
      return {
        strategy: '空仓观望，等待情绪修复',
        targetStocks: [],
        position: 0
      };
    
    case '试错':
      return {
        strategy: '轻仓试错新题材，关注首板',
        targetStocks: ['首板强势股', '新题材龙头'],
        position: 0.2
      };
    
    case '主升':
      return {
        strategy: '积极参与，持股待涨',
        targetStocks: emotion.continuousBoards.stocks,
        position: 0.6
      };
    
    case '高潮':
      return {
        strategy: '逢高减仓，保留利润',
        targetStocks: ['高位股减仓'],
        position: 0.3
      };
    
    case '退潮':
      return {
        strategy: '紧急避险，空仓或极小仓位',
        targetStocks: [],
        position: 0.1
      };
    
    default:
      return {
        strategy: '观望',
        targetStocks: [],
        position: 0
      };
  }
}

// 模拟数据
export function generateMockEmotionData(): MarketEmotion {
  return {
    date: '2026-02-27',
    limitUpCount: 45,
    limitDownCount: 8,
    upCount: 2850,
    downCount: 1980,
    flatCount: 302,
    continuousBoards: {
      height: 5,
      stocks: ['603XXX', '002XXX']
    },
    firstBoards: 32,
    brokenBoards: 12,
    yesterdayLimitUpPerformance: {
      avgChange: 1.85,
      positiveRatio: 0.65
    }
  };
}

// 测试
if (require.main === module) {
  const emotion = generateMockEmotionData();
  console.log(generateEmotionReport(emotion));
  
  const strategy = getEmotionStrategy(emotion);
  console.log('\n📋 策略建议:\n');
  console.log(`策略: ${strategy.strategy}`);
  console.log(`目标: ${strategy.targetStocks.join(', ')}`);
  console.log(`仓位: ${(strategy.position * 100).toFixed(0)}%`);
}
