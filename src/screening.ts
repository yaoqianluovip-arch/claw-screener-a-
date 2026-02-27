#!/usr/bin/env bun
/**
 * A股综合筛选器
 * 结合技术面（Williams %R超卖）和基本面（巴菲特公式）
 */

import { parseArgs } from 'util';
import { 
  getStocksWithCache, 
  filterByMarketType, 
  filterByExchange,
  excludeST,
  Stock 
} from './ashareTickers.js';
import { akshare } from './data/akshareAdapter.js';
import { 
  calculateWilliamsR, 
  calculateAllIndicators,
  isOversold,
  getTechnicalScore 
} from './technicalIndicators.js';
import { 
  calculateBuffettScoreAshare, 
  parseAKShareFinancialData,
  FundamentalData 
} from './formulas.js';
import { dbManager } from './database.js';

interface ScreenOptions {
  market: 'all' | 'sh' | 'sz' | 'bj' | 'hs300' | 'zz500' | 'cy' | 'kc';
  minBuffettScore: number;
  topN: number;
  format: 'text' | 'json' | 'telegram';
  excludeST: boolean;
  maxStocks: number;
}

interface ScreenResult {
  symbol: string;
  name: string;
  market: string;
  marketType: string;
  industry?: string;
  price: number;
  changePercent: number;
  williamsR: number;
  buffettScore: number;
  combinedScore: number;
  peTtm?: number;
  pb?: number;
  technicalDetails?: string;
}

const DEFAULT_OPTIONS: ScreenOptions = {
  market: 'all',
  minBuffettScore: 5,
  topN: 10,
  format: 'text',
  excludeST: true,
  maxStocks: 0 // 0 = 不限制
};

function parseOptions(): ScreenOptions {
  const { values } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      market: { type: 'string', default: DEFAULT_OPTIONS.market },
      'min-score': { type: 'string', default: String(DEFAULT_OPTIONS.minBuffettScore) },
      'top-n': { type: 'string', default: String(DEFAULT_OPTIONS.topN) },
      format: { type: 'string', default: DEFAULT_OPTIONS.format },
      'exclude-st': { type: 'boolean', default: DEFAULT_OPTIONS.excludeST },
      'max-stocks': { type: 'string', default: String(DEFAULT_OPTIONS.maxStocks) }
    },
    strict: false
  });

  return {
    market: (values.market as string) || DEFAULT_OPTIONS.market,
    minBuffettScore: parseInt(values['min-score'] as string) || DEFAULT_OPTIONS.minBuffettScore,
    topN: parseInt(values['top-n'] as string) || DEFAULT_OPTIONS.topN,
    format: (values.format as string) || DEFAULT_OPTIONS.format,
    excludeST: values['exclude-st'] as boolean,
    maxStocks: parseInt(values['max-stocks'] as string) || DEFAULT_OPTIONS.maxStocks
  };
}

async function getStockPool(options: ScreenOptions): Promise<Stock[]> {
  console.log('正在获取股票池...');
  
  let stocks: Stock[] = [];
  
  switch (options.market) {
    case 'hs300':
      // TODO: 实现沪深300获取
      console.log('沪深300成分股（待实现，暂时使用全A股）');
      stocks = await getStocksWithCache();
      break;
    case 'cy':
      stocks = filterByMarketType(await getStocksWithCache(), '创业板');
      break;
    case 'kc':
      stocks = filterByMarketType(await getStocksWithCache(), '科创板');
      break;
    case 'sh':
      stocks = filterByExchange(await getStocksWithCache(), 'SH');
      break;
    case 'sz':
      stocks = filterByExchange(await getStocksWithCache(), 'SZ');
      break;
    case 'bj':
      stocks = filterByExchange(await getStocksWithCache(), 'BJ');
      break;
    case 'all':
    default:
      stocks = await getStocksWithCache();
  }

  // 排除ST股票
  if (options.excludeST) {
    stocks = excludeST(stocks);
  }

  // 限制数量（用于测试）
  if (options.maxStocks > 0) {
    stocks = stocks.slice(0, options.maxStocks);
  }

  return stocks;
}

async function analyzeStock(stock: Stock): Promise<ScreenResult | null> {
  try {
    const symbol = stock.symbol;
    
    // 1. 获取价格数据（优先从缓存）
    let priceData;
    if (dbManager.isPriceDataValid(symbol, 24)) {
      priceData = dbManager.getPriceData(symbol, 60);
    } else {
      priceData = await akshare.getHistoryData(symbol.replace(/\.SH$|\.SZ$|\.BJ$/, ''));
      if (priceData.length > 0) {
        dbManager.savePriceData(symbol, priceData);
      }
    }

    if (priceData.length < 21) {
      return null; // 数据不足
    }

    // 2. 计算技术指标
    const williamsR = calculateWilliamsR(priceData, 21);
    
    // 只分析超卖股票（优化性能）
    if (williamsR > -70) {
      return null;
    }

    // 3. 获取实时行情
    const quote = await akshare.getRealTimeQuote(symbol.replace(/\.SH$|\.SZ$|\.BJ$/, ''));
    if (!quote) return null;

    // 4. 获取财务数据
    let fundamentalData: FundamentalData | null = null;
    if (dbManager.isFinancialDataValid(symbol, 7)) {
      fundamentalData = dbManager.getFinancialData(symbol);
    } else {
      const rawFinancial = await akshare.getFinancialIndicators(symbol.replace(/\.SH$|\.SZ$|\.BJ$/, ''));
      if (rawFinancial) {
        fundamentalData = parseAKShareFinancialData(rawFinancial);
        dbManager.saveFinancialData(symbol, rawFinancial);
      }
    }

    // 5. 计算巴菲特评分
    const buffettScore = fundamentalData ? calculateBuffettScoreAshare(fundamentalData) : 0;

    // 6. 计算综合评分
    const technicalScore = (williamsR + 100) / 100 * 100; // 归一化到 0-100
    const combinedScore = technicalScore * 0.3 + (buffettScore / 10 * 100) * 0.7;

    return {
      symbol: stock.symbol,
      name: stock.name,
      market: stock.market,
      marketType: stock.marketType,
      industry: stock.industry,
      price: quote.price,
      changePercent: quote.changePercent,
      williamsR,
      buffettScore,
      combinedScore,
      peTtm: quote.peTtm,
      pb: quote.pb
    };
  } catch (error) {
    console.error(`分析 ${stock.symbol} 失败:`, error);
    return null;
  }
}

async function runScreening(options: ScreenOptions): Promise<void> {
  console.log(`\n📊 A股综合筛选启动`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`市场: ${options.market}`);
  console.log(`最低巴菲特评分: ${options.minBuffettScore}/10`);
  console.log(`输出数量: 前${options.topN}名`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);

  // 初始化数据库
  await dbManager.init();

  // 获取股票池
  const stocks = await getStockPool(options);
  console.log(`股票池: ${stocks.length} 只\n`);

  // 分析每只股票
  console.log('正在分析...');
  const results: ScreenResult[] = [];
  
  for (let i = 0; i < stocks.length; i++) {
    const stock = stocks[i];
    process.stdout.write(`\r进度: ${i + 1}/${stocks.length} (${stock.symbol})`);
    
    const result = await analyzeStock(stock);
    if (result && result.buffettScore >= options.minBuffettScore) {
      results.push(result);
    }
    
    // 简单的速率限制
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  console.log('\n');

  // 排序并取前N
  const ranked = results
    .sort((a, b) => b.combinedScore - a.combinedScore)
    .slice(0, options.topN);

  // 输出结果
  if (options.format === 'json') {
    console.log(JSON.stringify({
      market: options.market,
      scanned: stocks.length,
      oversold: results.length,
      quality: ranked.length,
      results: ranked
    }, null, 2));
  } else if (options.format === 'telegram') {
    outputTelegramFormat(ranked, options);
  } else {
    outputTextFormat(ranked, options, stocks.length, results.length);
  }

  // 关闭数据库
  dbManager.close();
}

function outputTextFormat(
  results: ScreenResult[], 
  options: ScreenOptions,
  totalScanned: number,
  totalOversold: number
): void {
  console.log(`📊 A股综合质量筛选 (${getMarketName(options.market)})`);
  console.log(`技术面: 超卖信号 (Williams %R < -80)`);
  console.log(`基本面: 巴菲特10公式（A股适配版）`);
  console.log(`最低巴菲特评分: ${options.minBuffettScore}/10\n`);

  console.log(`扫描结果:`);
  console.log(`  总股票数: ${totalScanned}`);
  console.log(`  超卖股票: ${totalOversold}`);
  console.log(`  优质股票: ${results.length} (评分 ≥${options.minBuffettScore}/10)\n`);

  if (results.length === 0) {
    console.log('❌ 未找到符合条件的股票');
    return;
  }

  console.log(`🌟 Top ${results.length} 机会:\n`);

  results.forEach((r, i) => {
    console.log(`${i + 1}. ${r.code || r.symbol} ${r.name}`);
    console.log(`   综合: ${r.combinedScore.toFixed(1)}% | 巴菲特: ${r.buffettScore}/10 | WR: ${r.williamsR.toFixed(1)}`);
    console.log(`   价格: ¥${r.price.toFixed(2)} (${r.changePercent >= 0 ? '+' : ''}${r.changePercent.toFixed(2)}%)`);
    if (r.peTtm) console.log(`   PE: ${r.peTtm.toFixed(2)} | PB: ${r.pb?.toFixed(2) || 'N/A'}`);
    console.log(`   市场: ${r.marketType} | 行业: ${r.industry || 'N/A'}\n`);
  });
}

function outputTelegramFormat(results: ScreenResult[], options: ScreenOptions): void {
  console.log(`📊 A股综合质量筛选 (${getMarketName(options.market)})`);
  console.log(`扫描: ${results.length} 只优质股票\n`);

  if (results.length === 0) {
    console.log('❌ 未找到符合条件的股票');
    return;
  }

  console.log(`🌟 Top ${results.length} 机会:\n`);

  results.forEach((r, i) => {
    const changeEmoji = r.changePercent >= 0 ? '🟢' : '🔴';
    console.log(`${i + 1}. **${r.name}** — 综合: ${r.combinedScore.toFixed(0)}% | 巴菲特: ${r.buffettScore}/10`);
    console.log(`   价格: ¥${r.price.toFixed(2)} ${changeEmoji} ${r.changePercent.toFixed(2)}%`);
    console.log(`   WR: ${r.williamsR.toFixed(1)} | PE: ${r.peTtm?.toFixed(1) || 'N/A'}\n`);
  });
}

function getMarketName(market: string): string {
  const names: Record<string, string> = {
    'all': '全市场',
    'sh': '上海',
    'sz': '深圳',
    'bj': '北京',
    'hs300': '沪深300',
    'zz500': '中证500',
    'cy': '创业板',
    'kc': '科创板'
  };
  return names[market] || market;
}

// 运行
const options = parseOptions();
runScreening(options).catch(console.error);
