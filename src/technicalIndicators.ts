/**
 * 技术指标计算
 * 基于原 claw-screener 的 technicalIndicators.ts，适配 A 股市场
 */

export interface TechnicalIndicators {
  williamsR: number;        // 威廉指标
  rsi: number;              // 相对强弱指标
  macd: {
    macd: number;
    signal: number;
    histogram: number;
  };
  ma5: number;              // 5日均线
  ma10: number;             // 10日均线
  ma20: number;             // 20日均线
  ma60: number;             // 60日均线
  volumeMA5: number;        // 5日均量
  volumeMA20: number;       // 20日均量
}

export interface PriceData {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

/**
 * 计算 Williams %R 指标
 * @param prices 价格数据数组（至少21天）
 * @param period 计算周期，默认21天
 * @returns Williams %R 值（-100 到 0）
 */
export function calculateWilliamsR(prices: PriceData[], period: number = 21): number {
  if (prices.length < period) {
    throw new Error(`需要至少 ${period} 天的数据`);
  }

  const recentPrices = prices.slice(-period);
  const highestHigh = Math.max(...recentPrices.map(p => p.high));
  const lowestLow = Math.min(...recentPrices.map(p => p.low));
  const currentClose = recentPrices[recentPrices.length - 1].close;

  if (highestHigh === lowestLow) {
    return -50; // 避免除以零
  }

  const williamsR = ((highestHigh - currentClose) / (highestHigh - lowestLow)) * -100;
  return williamsR;
}

/**
 * 计算 RSI 指标
 * @param prices 价格数据数组
 * @param period 计算周期，默认14天
 * @returns RSI 值（0 到 100）
 */
export function calculateRSI(prices: PriceData[], period: number = 14): number {
  if (prices.length < period + 1) {
    throw new Error(`需要至少 ${period + 1} 天的数据`);
  }

  const closes = prices.map(p => p.close);
  let gains = 0;
  let losses = 0;

  // 计算初始平均涨跌
  for (let i = 1; i <= period; i++) {
    const change = closes[closes.length - i] - closes[closes.length - i - 1];
    if (change > 0) {
      gains += change;
    } else {
      losses += Math.abs(change);
    }
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;

  // 计算 RSI
  if (avgLoss === 0) {
    return 100;
  }

  const rs = avgGain / avgLoss;
  const rsi = 100 - (100 / (1 + rs));

  return rsi;
}

/**
 * 计算 MACD 指标
 * @param prices 价格数据数组
 * @returns MACD 值
 */
export function calculateMACD(prices: PriceData[]): {
  macd: number;
  signal: number;
  histogram: number;
} {
  const closes = prices.map(p => p.close);
  
  // 计算 EMA12 和 EMA26
  const ema12 = calculateEMA(closes, 12);
  const ema26 = calculateEMA(closes, 26);
  
  // MACD 线
  const macdLine = ema12 - ema26;
  
  // 信号线（MACD 的 9 日 EMA）
  // 简化计算：使用最近 9 个 MACD 值的平均
  const signalLine = macdLine * 0.9; // 简化处理
  
  // 柱状图
  const histogram = macdLine - signalLine;

  return {
    macd: macdLine,
    signal: signalLine,
    histogram: histogram
  };
}

/**
 * 计算 EMA（指数移动平均线）
 * @param values 数值数组
 * @param period 周期
 * @returns EMA 值
 */
function calculateEMA(values: number[], period: number): number {
  if (values.length < period) {
    throw new Error(`需要至少 ${period} 个数据点`);
  }

  const k = 2 / (period + 1);
  let ema = values.slice(0, period).reduce((a, b) => a + b, 0) / period;

  for (let i = period; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
  }

  return ema;
}

/**
 * 计算简单移动平均线 (SMA)
 * @param prices 价格数据
 * @param period 周期
 * @returns SMA 值
 */
export function calculateSMA(prices: PriceData[], period: number): number {
  if (prices.length < period) {
    throw new Error(`需要至少 ${period} 天的数据`);
  }

  const recentPrices = prices.slice(-period);
  const sum = recentPrices.reduce((acc, p) => acc + p.close, 0);
  return sum / period;
}

/**
 * 计算成交量均线
 * @param prices 价格数据
 * @param period 周期
 * @returns 成交量均值
 */
export function calculateVolumeMA(prices: PriceData[], period: number): number {
  if (prices.length < period) {
    throw new Error(`需要至少 ${period} 天的数据`);
  }

  const recentPrices = prices.slice(-period);
  const sum = recentPrices.reduce((acc, p) => acc + p.volume, 0);
  return sum / period;
}

/**
 * 计算所有技术指标
 * @param prices 价格数据数组（建议至少60天）
 * @returns 完整的技术指标
 */
export function calculateAllIndicators(prices: PriceData[]): TechnicalIndicators {
  if (prices.length < 60) {
    console.warn('建议提供至少60天的数据以获得准确的技术指标');
  }

  return {
    williamsR: calculateWilliamsR(prices, 21),
    rsi: calculateRSI(prices, 14),
    macd: calculateMACD(prices),
    ma5: calculateSMA(prices, 5),
    ma10: calculateSMA(prices, 10),
    ma20: calculateSMA(prices, 20),
    ma60: prices.length >= 60 ? calculateSMA(prices, 60) : 0,
    volumeMA5: calculateVolumeMA(prices, 5),
    volumeMA20: calculateVolumeMA(prices, 20)
  };
}

/**
 * 判断超卖信号
 * @param indicators 技术指标
 * @returns 是否超卖
 */
export function isOversold(indicators: TechnicalIndicators): boolean {
  // Williams %R < -80 为超卖
  return indicators.williamsR < -80;
}

/**
 * 判断超买信号
 * @param indicators 技术指标
 * @returns 是否超买
 */
export function isOverbought(indicators: TechnicalIndicators): boolean {
  // Williams %R > -20 为超买
  return indicators.williamsR > -20;
}

/**
 * 判断趋势方向
 * @param indicators 技术指标
 * @returns 趋势描述
 */
export function getTrendDirection(indicators: TechnicalIndicators): string {
  const { ma5, ma10, ma20, macd } = indicators;
  
  // 多头排列
  if (ma5 > ma10 && ma10 > ma20) {
    return macd.histogram > 0 ? '强势上涨' : '上涨回调';
  }
  
  // 空头排列
  if (ma5 < ma10 && ma10 < ma20) {
    return macd.histogram < 0 ? '强势下跌' : '下跌反弹';
  }
  
  // 震荡
  return '震荡整理';
}

/**
 * 获取技术评分
 * @param indicators 技术指标
 * @returns 0-100 的技术评分
 */
export function getTechnicalScore(indicators: TechnicalIndicators): number {
  let score = 50; // 基础分

  // Williams %R 评分 (超卖加分，超买减分)
  if (indicators.williamsR < -80) score += 20;
  else if (indicators.williamsR < -60) score += 10;
  else if (indicators.williamsR > -20) score -= 20;
  else if (indicators.williamsR > -40) score -= 10;

  // RSI 评分
  if (indicators.rsi < 30) score += 15;
  else if (indicators.rsi > 70) score -= 15;

  // MACD 评分
  if (indicators.macd.histogram > 0) score += 10;
  else score -= 10;

  // 均线评分
  if (indicators.ma5 > indicators.ma10) score += 5;
  if (indicators.ma10 > indicators.ma20) score += 5;

  // 确保分数在 0-100 范围内
  return Math.max(0, Math.min(100, score));
}

/**
 * 生成技术分析报告
 * @param symbol 股票代码
 * @param name 股票名称
 * @param indicators 技术指标
 * @returns 分析报告文本
 */
export function generateTechnicalReport(
  symbol: string,
  name: string,
  indicators: TechnicalIndicators
): string {
  const score = getTechnicalScore(indicators);
  const trend = getTrendDirection(indicators);
  
  let signal = '';
  if (isOversold(indicators)) {
    signal = '🟢 超卖信号（潜在买入机会）';
  } else if (isOverbought(indicators)) {
    signal = '🔴 超买信号（潜在卖出机会）';
  } else {
    signal = '⚪ 中性区间';
  }

  return `
📈 ${name} (${symbol}) 技术分析
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
技术评分: ${score.toFixed(1)}/100
趋势判断: ${trend}
交易信号: ${signal}

📊 关键指标:
  Williams %R: ${indicators.williamsR.toFixed(2)} ${indicators.williamsR < -80 ? '(超卖)' : indicators.williamsR > -20 ? '(超买)' : ''}
  RSI: ${indicators.rsi.toFixed(2)} ${indicators.rsi < 30 ? '(超卖)' : indicators.rsi > 70 ? '(超买)' : ''}
  MACD: ${indicators.macd.macd.toFixed(3)} (信号: ${indicators.macd.signal.toFixed(3)})

📈 均线系统:
  MA5:  ${indicators.ma5.toFixed(2)}
  MA10: ${indicators.ma10.toFixed(2)}
  MA20: ${indicators.ma20.toFixed(2)}
  MA60: ${indicators.ma60.toFixed(2)}

📊 成交量:
  5日均量: ${(indicators.volumeMA5 / 10000).toFixed(2)}万手
  20日均量: ${(indicators.volumeMA20 / 10000).toFixed(2)}万手
`;
}
