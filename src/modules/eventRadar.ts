/**
 * 事件雷达系统
 * 监控突发政策、公告、新闻，捕捉交易机会
 */

export interface MarketEvent {
  id: string;
  timestamp: string;
  type: '政策' | '公司公告' | '行业新闻' | '宏观数据' | '国际市场';
  title: string;
  content: string;
  source: string;
  importance: '高' | '中' | '低';
  relatedStocks: string[];
  sentiment: '利好' | '利空' | '中性';
  impactDuration: '短期' | '中期' | '长期';
}

export interface EventSignal {
  event: MarketEvent;
  signal: '买入' | '卖出' | '观望';
  targetPrice?: number;
  stopLoss?: number;
  confidence: number;
  reasoning: string;
}

// 政策关键词库
const POLICY_KEYWORDS = {
  利好: [
    '降准', '降息', '宽松', '刺激', '支持', '鼓励', '扶持', '补贴',
    '减税', '降费', '放宽', '放开', '试点', '创新', '改革'
  ],
  利空: [
    '收紧', '调控', '限制', '禁止', '处罚', '监管', '规范', '整顿',
    '退市', '风险', '泡沫', '过热', '降温'
  ]
};

// 行业政策敏感度
const SENSITIVE_INDUSTRIES: Record<string, string[]> = {
  '房地产': ['降准', '降息', '限购', '限贷', '调控'],
  '新能源': ['补贴', '碳中和', '碳达峰', '光伏', '风电'],
  '半导体': ['芯片', '国产替代', '制裁', '出口管制'],
  '医药': ['集采', '医保', '创新药', '疫苗'],
  '金融': ['降准', '降息', '注册制', '退市']
};

/**
 * 解析事件影响
 */
export function analyzeEvent(event: MarketEvent): EventSignal {
  let signal: '买入' | '卖出' | '观望' = '观望';
  let confidence = 50;
  let reasoning = '';
  
  // 根据事件类型分析
  switch (event.type) {
    case '政策':
      const policyAnalysis = analyzePolicyEvent(event);
      signal = policyAnalysis.signal;
      confidence = policyAnalysis.confidence;
      reasoning = policyAnalysis.reasoning;
      break;
      
    case '公司公告':
      const announcementAnalysis = analyzeAnnouncementEvent(event);
      signal = announcementAnalysis.signal;
      confidence = announcementAnalysis.confidence;
      reasoning = announcementAnalysis.reasoning;
      break;
      
    case '行业新闻':
      const industryAnalysis = analyzeIndustryEvent(event);
      signal = industryAnalysis.signal;
      confidence = industryAnalysis.confidence;
      reasoning = industryAnalysis.reasoning;
      break;
      
    default:
      reasoning = '事件影响不明确，建议观望';
  }
  
  // 重要性加成
  if (event.importance === '高') {
    confidence = Math.min(95, confidence + 15);
  } else if (event.importance === '低') {
    confidence = Math.max(30, confidence - 10);
  }
  
  return {
    event,
    signal,
    confidence,
    reasoning
  };
}

/**
 * 分析政策事件
 */
function analyzePolicyEvent(event: MarketEvent): {
  signal: '买入' | '卖出' | '观望';
  confidence: number;
  reasoning: string;
} {
  const content = event.title + event.content;
  let signal: '买入' | '卖出' | '观望' = '观望';
  let confidence = 50;
  let reasoning = '';
  
  // 检测利好关键词
  const positiveMatches = POLICY_KEYWORDS.利好.filter(k => content.includes(k));
  const negativeMatches = POLICY_KEYWORDS.利空.filter(k => content.includes(k));
  
  if (positiveMatches.length > negativeMatches.length) {
    signal = '买入';
    confidence = 60 + positiveMatches.length * 10;
    reasoning = `政策利好: ${positiveMatches.join(', ')}`;
  } else if (negativeMatches.length > positiveMatches.length) {
    signal = '卖出';
    confidence = 60 + negativeMatches.length * 10;
    reasoning = `政策利空: ${negativeMatches.join(', ')}`;
  } else {
    reasoning = '政策影响中性，需进一步观察';
  }
  
  // 检测行业敏感度
  for (const [industry, keywords] of Object.entries(SENSITIVE_INDUSTRIES)) {
    if (keywords.some(k => content.includes(k))) {
      confidence += 10;
      reasoning += ` | 涉及敏感行业: ${industry}`;
      break;
    }
  }
  
  return { signal, confidence: Math.min(95, confidence), reasoning };
}

/**
 * 分析公司公告
 */
function analyzeAnnouncementEvent(event: MarketEvent): {
  signal: '买入' | '卖出' | '观望';
  confidence: number;
  reasoning: string;
} {
  const content = event.title + event.content;
  
  // 重大利好公告
  const positivePatterns = [
    { pattern: /业绩预增.*(\d{2,})%/i, weight: 80 },
    { pattern: /中标.*(\d+\.?\d*)亿/i, weight: 75 },
    { pattern: /签订.*重大合同/i, weight: 70 },
    { pattern: /回购.*股份/i, weight: 65 },
    { pattern: /增持/i, weight: 60 },
    { pattern: /分红|送转/i, weight: 55 }
  ];
  
  // 重大利空公告
  const negativePatterns = [
    { pattern: /业绩预亏|业绩预降/i, weight: 80 },
    { pattern: /减持/i, weight: 70 },
    { pattern: /解禁/i, weight: 65 },
    { pattern: /诉讼|仲裁/i, weight: 60 },
    { pattern: /停产|停工/i, weight: 75 },
    { pattern: /退市风险/i, weight: 90 }
  ];
  
  let positiveScore = 0;
  let negativeScore = 0;
  let reasoning = '';
  
  for (const { pattern, weight } of positivePatterns) {
    if (pattern.test(content)) {
      positiveScore = Math.max(positiveScore, weight);
      reasoning = `重大利好: ${event.title}`;
    }
  }
  
  for (const { pattern, weight } of negativePatterns) {
    if (pattern.test(content)) {
      negativeScore = Math.max(negativeScore, weight);
      reasoning = `重大利空: ${event.title}`;
    }
  }
  
  if (positiveScore > negativeScore) {
    return { signal: '买入', confidence: positiveScore, reasoning };
  } else if (negativeScore > positiveScore) {
    return { signal: '卖出', confidence: negativeScore, reasoning };
  }
  
  return { signal: '观望', confidence: 50, reasoning: '公告影响不明确' };
}

/**
 * 分析行业新闻
 */
function analyzeIndustryEvent(event: MarketEvent): {
  signal: '买入' | '卖出' | '观望';
  confidence: number;
  reasoning: string;
} {
  const content = event.title + event.content;
  
  // 产品价格变动
  const priceUpPattern = /(涨价|价格上涨|提价|上调).*?(\d+\.?\d*)%/i;
  const priceDownPattern = /(降价|价格下跌|降价|下调).*?(\d+\.?\d*)%/i;
  
  if (priceUpPattern.test(content)) {
    const match = content.match(priceUpPattern);
    const percentage = match ? parseFloat(match[2]) : 0;
    return {
      signal: '买入',
      confidence: Math.min(85, 60 + percentage / 2),
      reasoning: `产品涨价 ${percentage}%，利好业绩`
    };
  }
  
  if (priceDownPattern.test(content)) {
    const match = content.match(priceDownPattern);
    const percentage = match ? parseFloat(match[2]) : 0;
    return {
      signal: '卖出',
      confidence: Math.min(85, 60 + percentage / 2),
      reasoning: `产品降价 ${percentage}%，利空业绩`
    };
  }
  
  return { signal: '观望', confidence: 50, reasoning: '行业新闻影响不明确' };
}

/**
 * 筛选高优先级事件
 */
export function filterHighPriorityEvents(events: MarketEvent[]): MarketEvent[] {
  return events
    .filter(e => e.importance === '高' || e.sentiment !== '中性')
    .sort((a, b) => {
      // 按时间和重要性排序
      const timeDiff = new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
      if (Math.abs(timeDiff) > 3600000) return timeDiff; // 超过1小时按时间
      
      const importanceOrder = { '高': 3, '中': 2, '低': 1 };
      return importanceOrder[b.importance] - importanceOrder[a.importance];
    });
}

/**
 * 生成事件雷达报告
 */
export function generateEventRadarReport(events: MarketEvent[]): string {
  if (events.length === 0) {
    return '📡 事件雷达: 暂无重大事件\n';
  }
  
  const highPriorityEvents = filterHighPriorityEvents(events);
  const signals = highPriorityEvents.map(analyzeEvent);
  
  let report = `📡 事件雷达报告 (${new Date().toLocaleDateString()})\n`;
  report += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  
  // 买入信号
  const buySignals = signals.filter(s => s.signal === '买入');
  if (buySignals.length > 0) {
    report += `🟢 买入信号 (${buySignals.length}个):\n\n`;
    buySignals.slice(0, 3).forEach(s => {
      report += `  📈 ${s.event.title}\n`;
      report += `     类型: ${s.event.type} | 置信度: ${s.confidence}%\n`;
      report += `     理由: ${s.reasoning}\n`;
      if (s.event.relatedStocks.length > 0) {
        report += `     相关: ${s.event.relatedStocks.join(', ')}\n`;
      }
      report += '\n';
    });
  }
  
  // 卖出信号
  const sellSignals = signals.filter(s => s.signal === '卖出');
  if (sellSignals.length > 0) {
    report += `🔴 卖出信号 (${sellSignals.length}个):\n\n`;
    sellSignals.slice(0, 3).forEach(s => {
      report += `  📉 ${s.event.title}\n`;
      report += `     类型: ${s.event.type} | 置信度: ${s.confidence}%\n`;
      report += `     理由: ${s.reasoning}\n\n`;
    });
  }
  
  // 最新事件
  report += `📰 最新事件:\n\n`;
  events.slice(0, 5).forEach(e => {
    const emoji = e.importance === '高' ? '🔥' : e.importance === '中' ? '📌' : '•';
    const sentimentEmoji = e.sentiment === '利好' ? '🟢' : e.sentiment === '利空' ? '🔴' : '⚪';
    report += `  ${emoji} [${e.type}] ${e.title} ${sentimentEmoji}\n`;
  });
  
  return report;
}

/**
 * 事件驱动交易策略
 */
export function generateEventDrivenStrategy(events: MarketEvent[]): {
  strategy: string;
  actions: { stock: string; action: '买入' | '卖出'; price?: number }[];
  holdingPeriod: number;  // 建议持有天数
} {
  const signals = events.map(analyzeEvent);
  const buySignals = signals.filter(s => s.signal === '买入' && s.confidence >= 70);
  const sellSignals = signals.filter(s => s.signal === '卖出' && s.confidence >= 70);
  
  const actions: { stock: string; action: '买入' | '卖出'; price?: number }[] = [];
  
  // 收集买入标的
  buySignals.forEach(s => {
    s.event.relatedStocks.forEach(stock => {
      actions.push({ stock, action: '买入' });
    });
  });
  
  // 收集卖出标的
  sellSignals.forEach(s => {
    s.event.relatedStocks.forEach(stock => {
      actions.push({ stock, action: '卖出' });
    });
  });
  
  // 确定持有周期
  let holdingPeriod = 1; // 默认1天
  const hasLongTermEvent = events.some(e => e.impactDuration === '长期');
  const hasShortTermEvent = events.some(e => e.impactDuration === '短期');
  
  if (hasLongTermEvent) holdingPeriod = 5;
  else if (!hasShortTermEvent) holdingPeriod = 3;
  
  return {
    strategy: buySignals.length > 0 
      ? `事件驱动: ${buySignals[0].event.title}`
      : '暂无明确事件驱动机会',
    actions,
    holdingPeriod
  };
}

// 模拟数据
export function generateMockEventData(): MarketEvent[] {
  return [
    {
      id: '1',
      timestamp: new Date().toISOString(),
      type: '政策',
      title: '央行宣布降准0.5个百分点',
      content: '为支持实体经济发展，央行决定下调金融机构存款准备金率0.5个百分点',
      source: '央行官网',
      importance: '高',
      relatedStocks: ['000001.SZ', '600036.SH'],
      sentiment: '利好',
      impactDuration: '中期'
    },
    {
      id: '2',
      timestamp: new Date(Date.now() - 3600000).toISOString(),
      type: '公司公告',
      title: '宁德时代：签订重大合同，金额超100亿元',
      content: '公司与某国际车企签订动力电池供应合同，预计金额超过100亿元',
      source: '深交所公告',
      importance: '高',
      relatedStocks: ['300750.SZ'],
      sentiment: '利好',
      impactDuration: '长期'
    },
    {
      id: '3',
      timestamp: new Date(Date.now() - 7200000).toISOString(),
      type: '行业新闻',
      title: '硅料价格继续上涨，涨幅达15%',
      content: '受供需紧张影响，硅料价格本周继续上涨，涨幅达15%',
      source: '行业媒体',
      importance: '中',
      relatedStocks: ['600438.SH', '002129.SZ'],
      sentiment: '利好',
      impactDuration: '短期'
    }
  ];
}

// 测试
if (require.main === module) {
  const events = generateMockEventData();
  console.log(generateEventRadarReport(events));
  
  console.log('\n📋 事件驱动策略:\n');
  const strategy = generateEventDrivenStrategy(events);
  console.log(`策略: ${strategy.strategy}`);
  console.log(`持有期: ${strategy.holdingPeriod}天`);
  console.log('操作:');
  strategy.actions.forEach(a => {
    console.log(`  ${a.action} ${a.stock}`);
  });
}
