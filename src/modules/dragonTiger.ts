/**
 * 龙虎榜分析系统
 * 解析游资动向，识别量化席位，跟踪机构行为
 */

export interface DragonTigerEntry {
  symbol: string;
  name: string;
  date: string;
  reason: string;           // 上榜原因（日涨幅偏离值、日换手率等）
  buyAmount: number;        // 买入金额（万元）
  sellAmount: number;       // 卖出金额（万元）
  netAmount: number;        // 净额（万元）
  seats: DragonTigerSeat[]; // 席位详情
}

export interface DragonTigerSeat {
  seatName: string;
  seatType: '机构' | '游资' | '量化' | '散户' | '未知';
  buyAmount: number;
  sellAmount: number;
  netAmount: number;
}

// 知名游资席位库
export const FAMOUS_YOUZI: Record<string, string> = {
  '国泰君安证券股份有限公司南京太平南路证券营业部': '作手新一',
  '中国银河证券股份有限公司绍兴证券营业部': '赵老哥',
  '华泰证券股份有限公司深圳益田路荣超商务中心证券营业部': '深圳帮',
  '中信证券股份有限公司上海溧阳路证券营业部': '孙哥',
  '国金证券股份有限公司上海互联网证券分公司': '小鳄鱼',
  '华鑫证券有限责任公司上海宛平南路证券营业部': '炒股养家',
  '东方财富证券股份有限公司拉萨团结路第一证券营业部': '东财散户',
  '东方财富证券股份有限公司拉萨东环路第一证券营业部': '东财散户',
  '中国国际金融股份有限公司上海分公司': '量化中金',
  '华泰证券股份有限公司总部': '量化华泰',
};

// 量化席位识别
export const QUANT_SEATS = [
  '中国国际金融股份有限公司',
  '华泰证券股份有限公司总部',
  '中信证券股份有限公司总部',
  '国泰君安证券股份有限公司总部',
  '招商证券股份有限公司深圳深南东路证券营业部',
];

// 机构席位识别
export const INSTITUTION_SEATS = [
  '机构专用',
];

/**
 * 识别席位类型
 */
export function identifySeatType(seatName: string): DragonTigerSeat['seatType'] {
  // 机构专用
  if (INSTITUTION_SEATS.some(s => seatName.includes(s))) {
    return '机构';
  }
  
  // 量化席位
  if (QUANT_SEATS.some(s => seatName.includes(s) || seatName === s)) {
    return '量化';
  }
  
  // 知名游资
  if (FAMOUS_YOUZI[seatName]) {
    return '游资';
  }
  
  // 东财散户大本营
  if (seatName.includes('东方财富') && seatName.includes('拉萨')) {
    return '散户';
  }
  
  return '未知';
}

/**
 * 获取席位昵称
 */
export function getSeatNickname(seatName: string): string {
  return FAMOUS_YOUZI[seatName] || seatName;
}

/**
 * 分析龙虎榜数据
 */
export function analyzeDragonTiger(data: DragonTigerEntry): {
  mainForce: string;
  sentiment: '强势' | '中性' | '弱势';
  riskLevel: '高' | '中' | '低';
  suggestion: string;
} {
  const { seats, netAmount } = data;
  
  // 统计各类席位
  const stats = {
    institution: { count: 0, netAmount: 0 },
    youzi: { count: 0, netAmount: 0 },
    quant: { count: 0, netAmount: 0 },
    retail: { count: 0, netAmount: 0 }
  };
  
  seats.forEach(seat => {
    switch (seat.seatType) {
      case '机构':
        stats.institution.count++;
        stats.institution.netAmount += seat.netAmount;
        break;
      case '游资':
        stats.youzi.count++;
        stats.youzi.netAmount += seat.netAmount;
        break;
      case '量化':
        stats.quant.count++;
        stats.quant.netAmount += seat.netAmount;
        break;
      case '散户':
        stats.retail.count++;
        stats.retail.netAmount += seat.netAmount;
        break;
    }
  });
  
  // 判断主力
  let mainForce = '混合';
  if (stats.institution.netAmount > 5000 && stats.institution.netAmount > stats.youzi.netAmount) {
    mainForce = '机构主导';
  } else if (stats.youzi.netAmount > 5000) {
    mainForce = '游资主导';
  } else if (stats.quant.netAmount > 3000) {
    mainForce = '量化参与';
  }
  
  // 判断情绪
  let sentiment: '强势' | '中性' | '弱势' = '中性';
  if (netAmount > 10000 && stats.institution.netAmount > 0) {
    sentiment = '强势';
  } else if (netAmount < -5000 || stats.retail.netAmount > 3000) {
    sentiment = '弱势';
  }
  
  // 风险等级
  let riskLevel: '高' | '中' | '低' = '中';
  if (stats.quant.netAmount > 5000 || stats.retail.netAmount > 5000) {
    riskLevel = '高';
  } else if (stats.institution.netAmount > 8000) {
    riskLevel = '低';
  }
  
  // 建议
  let suggestion = '观望';
  if (sentiment === '强势' && riskLevel === '低') {
    suggestion = '可关注，次日低吸';
  } else if (riskLevel === '高') {
    suggestion = '回避，量化或散户主导';
  } else if (stats.youzi.netAmount > 8000) {
    suggestion = '游资强封，谨慎接力';
  }
  
  return { mainForce, sentiment, riskLevel, suggestion };
}

/**
 * 生成龙虎榜分析报告
 */
export function generateDragonTigerReport(data: DragonTigerEntry[]): string {
  if (data.length === 0) {
    return '📊 今日无龙虎榜数据\n';
  }
  
  let report = `🐲 龙虎榜分析报告 (${new Date().toLocaleDateString()})\n`;
  report += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  
  // 按净额排序
  const sorted = [...data].sort((a, b) => b.netAmount - a.netAmount);
  
  // 机构大买
  const institutionBuys = sorted.filter(d => 
    d.seats.some(s => s.seatType === '机构' && s.netAmount > 5000)
  );
  
  if (institutionBuys.length > 0) {
    report += `🏦 机构大买 (${institutionBuys.length}只):\n`;
    institutionBuys.slice(0, 5).forEach(d => {
      const analysis = analyzeDragonTiger(d);
      report += `  • ${d.name} (${d.symbol}): 净买${(d.netAmount/10000).toFixed(2)}亿 - ${analysis.suggestion}\n`;
    });
    report += '\n';
  }
  
  // 游资动向
  const youziActive = sorted.filter(d =>
    d.seats.some(s => s.seatType === '游资' && s.netAmount > 3000)
  );
  
  if (youziActive.length > 0) {
    report += `🔥 游资活跃 (${youziActive.length}只):\n`;
    youziActive.slice(0, 5).forEach(d => {
      const youziSeats = d.seats.filter(s => s.seatType === '游资' && s.netAmount > 1000);
      const names = youziSeats.map(s => getSeatNickname(s.seatName)).join(', ');
      report += `  • ${d.name}: ${names}\n`;
    });
    report += '\n';
  }
  
  // 量化席位警示
  const quantInvolved = sorted.filter(d =>
    d.seats.some(s => s.seatType === '量化' && Math.abs(s.netAmount) > 2000)
  );
  
  if (quantInvolved.length > 0) {
    report += `⚠️ 量化席位参与 (${quantInvolved.length}只，谨慎):\n`;
    quantInvolved.slice(0, 3).forEach(d => {
      report += `  • ${d.name} (${d.symbol})\n`;
    });
    report += '\n';
  }
  
  // 散户大本营
  const retailHeavy = sorted.filter(d =>
    d.seats.some(s => s.seatType === '散户' && s.netAmount > 3000)
  );
  
  if (retailHeavy.length > 0) {
    report += `👥 散户大本营买入 (${retailHeavy.length}只，回避):\n`;
    retailHeavy.slice(0, 3).forEach(d => {
      report += `  • ${d.name}\n`;
    });
    report += '\n';
  }
  
  return report;
}

/**
 * 追踪游资连续买入
 */
export function trackYouziContinuous(
  historyData: DragonTigerEntry[][],
  days: number = 3
): { symbol: string; name: string; youziName: string; continuousDays: number }[] {
  const youziTracker: Record<string, { name: string; youzi: string; dates: string[] }> = {};
  
  historyData.forEach((dayData, index) => {
    dayData.forEach(entry => {
      entry.seats.forEach(seat => {
        if (seat.seatType === '游资' && seat.netAmount > 1000) {
          const key = `${entry.symbol}_${seat.seatName}`;
          if (!youziTracker[key]) {
            youziTracker[key] = {
              name: entry.name,
              youzi: getSeatNickname(seat.seatName),
              dates: []
            };
          }
          youziTracker[key].dates.push(entry.date);
        }
      });
    });
  });
  
  // 筛选连续买入
  return Object.entries(youziTracker)
    .filter(([_, data]) => data.dates.length >= days)
    .map(([key, data]) => ({
      symbol: key.split('_')[0],
      name: data.name,
      youziName: data.youzi,
      continuousDays: data.dates.length
    }));
}

// 模拟数据
export function generateMockDragonTigerData(): DragonTigerEntry[] {
  return [
    {
      symbol: '002415.SZ',
      name: '海康威视',
      date: '2026-02-27',
      reason: '日涨幅偏离值达7%',
      buyAmount: 52000,
      sellAmount: 28000,
      netAmount: 24000,
      seats: [
        { seatName: '机构专用', seatType: '机构', buyAmount: 15000, sellAmount: 0, netAmount: 15000 },
        { seatName: '机构专用', seatType: '机构', buyAmount: 12000, sellAmount: 0, netAmount: 12000 },
        { seatName: '国泰君安证券股份有限公司南京太平南路证券营业部', seatType: '游资', buyAmount: 8000, sellAmount: 2000, netAmount: 6000 },
        { seatName: '中国国际金融股份有限公司上海分公司', seatType: '量化', buyAmount: 5000, sellAmount: 8000, netAmount: -3000 },
        { seatName: '东方财富证券股份有限公司拉萨团结路第一证券营业部', seatType: '散户', buyAmount: 12000, sellAmount: 18000, netAmount: -6000 }
      ]
    },
    {
      symbol: '300750.SZ',
      name: '宁德时代',
      date: '2026-02-27',
      reason: '日换手率达20%',
      buyAmount: 88000,
      sellAmount: 65000,
      netAmount: 23000,
      seats: [
        { seatName: '机构专用', seatType: '机构', buyAmount: 25000, sellAmount: 5000, netAmount: 20000 },
        { seatName: '中国银河证券股份有限公司绍兴证券营业部', seatType: '游资', buyAmount: 18000, sellAmount: 3000, netAmount: 15000 },
        { seatName: '华泰证券股份有限公司总部', seatType: '量化', buyAmount: 15000, sellAmount: 22000, netAmount: -7000 },
        { seatName: '东方财富证券股份有限公司拉萨东环路第一证券营业部', seatType: '散户', buyAmount: 30000, sellAmount: 35000, netAmount: -5000 }
      ]
    }
  ];
}

// 测试
if (require.main === module) {
  const mockData = generateMockDragonTigerData();
  console.log(generateDragonTigerReport(mockData));
  
  console.log('\n📊 个股详细分析:\n');
  mockData.forEach(d => {
    const analysis = analyzeDragonTiger(d);
    console.log(`${d.name}:`);
    console.log(`  主力: ${analysis.mainForce}`);
    console.log(`  情绪: ${analysis.sentiment}`);
    console.log(`  风险: ${analysis.riskLevel}`);
    console.log(`  建议: ${analysis.suggestion}\n`);
  });
}
