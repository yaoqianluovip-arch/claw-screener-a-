/**
 * A股版巴菲特公式计算
 * 基于原 claw-screener 的 formulas.ts，适配 A 股市场特点
 */

export interface FundamentalData {
  // 现金与负债
  cashAndEquiv: number;           // 货币资金
  interestBearingDebt: number;    // 有息负债
  
  // 杠杆指标
  debtToAsset: number;            // 资产负债率
  
  // 盈利能力
  roe: number;                    // 净资产收益率
  roa: number;                    // 总资产收益率
  grossMargin: number;            // 毛利率
  operatingMargin: number;        // 营业利润率
  netMargin: number;              // 净利率
  
  // 流动性
  currentRatio: number;           // 流动比率
  quickRatio: number;             // 速动比率
  
  // 运营效率
  assetTurnover: number;          // 总资产周转率
  inventoryTurnover: number;      // 存货周转率
  
  // 偿债能力
  interestCoverage: number;       // 利息保障倍数
  
  // 盈利稳定性
  profitableYears: number;        // 连续盈利年数
  
  // 现金流
  operatingCashFlow: number;      // 经营活动现金流
  freeCashFlow: number;           // 自由现金流
  
  // 股东回报
  dividendYield: number;          // 分红率
  payoutRatio: number;            // 派息率
  
  // 增长指标
  revenueGrowth: number;          // 营收增长率
  profitGrowth: number;           // 净利润增长率
  
  // 估值指标
  peTtm: number;                  // 市盈率TTM
  pb: number;                     // 市净率
}

/**
 * 计算巴菲特评分（A股适配版）
 * 满分10分，基于巴菲特价值投资原则，适配A股市场特点
 */
export function calculateBuffettScoreAshare(data: FundamentalData): number {
  let score = 0;
  const details: string[] = [];

  // 1. 现金 > 有息负债（财务安全）
  if (data.cashAndEquiv > data.interestBearingDebt) {
    score++;
    details.push('✓ 现金覆盖有息负债');
  } else {
    details.push('✗ 现金不足以覆盖有息负债');
  }

  // 2. 资产负债率 < 60%（A股企业杠杆普遍较高，放宽标准）
  if (data.debtToAsset < 0.6) {
    score++;
    details.push('✓ 资产负债率健康');
  } else {
    details.push('✗ 资产负债率过高');
  }

  // 3. ROE > 12%（A股优质企业标准，原15%偏高）
  if (data.roe > 0.12) {
    score++;
    details.push('✓ ROE 优秀');
  } else {
    details.push('✗ ROE 偏低');
  }

  // 4. 流动比率 > 1.5（短期偿债能力）
  if (data.currentRatio > 1.5) {
    score++;
    details.push('✓ 流动比率健康');
  } else {
    details.push('✗ 流动比率偏低');
  }

  // 5. 毛利率 > 25%（A股制造业为主，标准适中）
  if (data.grossMargin > 0.25) {
    score++;
    details.push('✓ 毛利率优秀');
  } else {
    details.push('✗ 毛利率偏低');
  }

  // 6. 总资产周转率 > 0.5（资产效率）
  if (data.assetTurnover > 0.5) {
    score++;
    details.push('✓ 资产周转率健康');
  } else {
    details.push('✗ 资产周转率偏低');
  }

  // 7. 利息保障倍数 > 3（偿债能力）
  if (data.interestCoverage > 3) {
    score++;
    details.push('✓ 利息保障倍数充足');
  } else {
    details.push('✗ 利息保障倍数不足');
  }

  // 8. 连续3年盈利（盈利稳定性）
  if (data.profitableYears >= 3) {
    score++;
    details.push('✓ 盈利稳定');
  } else {
    details.push('✗ 盈利稳定性不足');
  }

  // 9. 经营现金流 > 0（现金创造能力）
  if (data.operatingCashFlow > 0) {
    score++;
    details.push('✓ 经营现金流为正');
  } else {
    details.push('✗ 经营现金流为负');
  }

  // 10. 分红率 > 20% 或 ROE > 15%（股东回报或高盈利能力）
  if (data.dividendYield > 0.2 || data.roe > 0.15) {
    score++;
    details.push('✓ 股东回报良好或高盈利能力');
  } else {
    details.push('✗ 股东回报和盈利能力一般');
  }

  return score;
}

/**
 * 获取详细评分说明
 */
export function getBuffettScoreDetails(data: FundamentalData): {
  score: number;
  details: string[];
  summary: string;
} {
  const details: string[] = [];
  let score = 0;

  // 同上，但收集详细信息
  if (data.cashAndEquiv > data.interestBearingDebt) {
    score++;
    details.push(`✓ 现金覆盖有息负债: ${(data.cashAndEquiv / 100000000).toFixed(2)}亿 > ${(data.interestBearingDebt / 100000000).toFixed(2)}亿`);
  } else {
    details.push(`✗ 现金不足以覆盖有息负债: ${(data.cashAndEquiv / 100000000).toFixed(2)}亿 < ${(data.interestBearingDebt / 100000000).toFixed(2)}亿`);
  }

  if (data.debtToAsset < 0.6) {
    score++;
    details.push(`✓ 资产负债率健康: ${(data.debtToAsset * 100).toFixed(1)}%`);
  } else {
    details.push(`✗ 资产负债率过高: ${(data.debtToAsset * 100).toFixed(1)}%`);
  }

  if (data.roe > 0.12) {
    score++;
    details.push(`✓ ROE 优秀: ${(data.roe * 100).toFixed(1)}%`);
  } else {
    details.push(`✗ ROE 偏低: ${(data.roe * 100).toFixed(1)}%`);
  }

  if (data.currentRatio > 1.5) {
    score++;
    details.push(`✓ 流动比率健康: ${data.currentRatio.toFixed(2)}`);
  } else {
    details.push(`✗ 流动比率偏低: ${data.currentRatio.toFixed(2)}`);
  }

  if (data.grossMargin > 0.25) {
    score++;
    details.push(`✓ 毛利率优秀: ${(data.grossMargin * 100).toFixed(1)}%`);
  } else {
    details.push(`✗ 毛利率偏低: ${(data.grossMargin * 100).toFixed(1)}%`);
  }

  if (data.assetTurnover > 0.5) {
    score++;
    details.push(`✓ 资产周转率健康: ${data.assetTurnover.toFixed(2)}`);
  } else {
    details.push(`✗ 资产周转率偏低: ${data.assetTurnover.toFixed(2)}`);
  }

  if (data.interestCoverage > 3) {
    score++;
    details.push(`✓ 利息保障倍数充足: ${data.interestCoverage.toFixed(1)}倍`);
  } else {
    details.push(`✗ 利息保障倍数不足: ${data.interestCoverage.toFixed(1)}倍`);
  }

  if (data.profitableYears >= 3) {
    score++;
    details.push(`✓ 盈利稳定: 连续${data.profitableYears}年盈利`);
  } else {
    details.push(`✗ 盈利稳定性不足: 仅${data.profitableYears}年盈利`);
  }

  if (data.operatingCashFlow > 0) {
    score++;
    details.push(`✓ 经营现金流为正: ${(data.operatingCashFlow / 100000000).toFixed(2)}亿`);
  } else {
    details.push(`✗ 经营现金流为负: ${(data.operatingCashFlow / 100000000).toFixed(2)}亿`);
  }

  if (data.dividendYield > 0.2 || data.roe > 0.15) {
    score++;
    if (data.dividendYield > 0.2) {
      details.push(`✓ 分红率良好: ${(data.dividendYield * 100).toFixed(1)}%`);
    } else {
      details.push(`✓ 高盈利能力: ROE ${(data.roe * 100).toFixed(1)}%`);
    }
  } else {
    details.push(`✗ 股东回报和盈利能力一般: 分红率${(data.dividendYield * 100).toFixed(1)}%, ROE ${(data.roe * 100).toFixed(1)}%`);
  }

  const summary = score >= 8 
    ? '优秀：具备长期投资价值'
    : score >= 6
    ? '良好：具备投资价值，需关注薄弱环节'
    : score >= 4
    ? '一般：需谨慎评估'
    : '较差：不建议投资';

  return { score, details, summary };
}

/**
 * 从 AKShare 原始数据转换为 FundamentalData
 */
export function parseAKShareFinancialData(rawData: any): FundamentalData {
  return {
    cashAndEquiv: rawData.货币资金 || 0,
    interestBearingDebt: (rawData.短期借款 || 0) + (rawData.长期借款 || 0) + (rawData.应付债券 || 0),
    debtToAsset: rawData.资产负债率 || 0,
    roe: rawData.净资产收益率 || 0,
    roa: rawData.总资产报酬率 || 0,
    grossMargin: rawData.毛利率 || 0,
    operatingMargin: rawData.营业利润率 || 0,
    netMargin: rawData.净利率 || 0,
    currentRatio: rawData.流动比率 || 0,
    quickRatio: rawData.速动比率 || 0,
    assetTurnover: rawData.总资产周转率 || 0,
    inventoryTurnover: rawData.存货周转率 || 0,
    interestCoverage: rawData.利息保障倍数 || 0,
    profitableYears: rawData.连续盈利年数 || 0,
    operatingCashFlow: rawData.经营活动现金流 || 0,
    freeCashFlow: rawData.自由现金流 || 0,
    dividendYield: rawData.股息率 || 0,
    payoutRatio: rawData.派息率 || 0,
    revenueGrowth: rawData.营收增长率 || 0,
    profitGrowth: rawData.净利润增长率 || 0,
    peTtm: rawData.市盈率 || 0,
    pb: rawData.市净率 || 0
  };
}
