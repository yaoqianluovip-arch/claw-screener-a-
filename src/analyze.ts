#!/usr/bin/env bun
/**
 * 个股深度分析
 * 使用巴菲特10公式对单只股票进行全面分析
 */

import { parseArgs } from 'util';
import { akshare } from './data/akshareAdapter.js';
import { 
  getBuffettScoreDetails, 
  parseAKShareFinancialData,
  FundamentalData 
} from './formulas.js';
import { 
  calculateAllIndicators,
  generateTechnicalReport 
} from './technicalIndicators.js';
import { dbManager } from './database.js';

interface AnalyzeOptions {
  symbol: string;
  format: 'text' | 'json' | 'telegram';
}

function parseOptions(): AnalyzeOptions {
  const { values, positionals } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      format: { type: 'string', default: 'text' }
    },
    strict: false,
    allowPositionals: true
  });

  const symbol = positionals[0];
  if (!symbol) {
    console.error('请提供股票代码，如: 000001.SZ 或 600519.SH');
    process.exit(1);
  }

  return {
    symbol: symbol.toUpperCase(),
    format: (values.format as string) || 'text'
  };
}

async function analyzeStock(options: AnalyzeOptions): Promise<void> {
  const { symbol } = options;
  const pureCode = symbol.replace(/\.SH$|\.SZ$|\.BJ$/i, '');

  console.log(`\n🔍 正在分析 ${symbol}...\n`);

  // 初始化数据库
  await dbManager.init();

  try {
    // 1. 获取实时行情
    const quote = await akshare.getRealTimeQuote(pureCode);
    if (!quote) {
      console.error(`无法获取 ${symbol} 的行情数据`);
      process.exit(1);
    }

    // 2. 获取历史价格数据
    let priceData;
    if (dbManager.isPriceDataValid(symbol, 24)) {
      priceData = dbManager.getPriceData(symbol, 120);
    } else {
      priceData = await akshare.getHistoryData(pureCode);
      if (priceData.length > 0) {
        dbManager.savePriceData(symbol, priceData);
      }
    }

    // 3. 计算技术指标
    const indicators = priceData.length >= 60 
      ? calculateAllIndicators(priceData)
      : null;

    // 4. 获取财务数据
    let fundamentalData: FundamentalData | null = null;
    if (dbManager.isFinancialDataValid(symbol, 7)) {
      const cached = dbManager.getFinancialData(symbol);
      if (cached) {
        fundamentalData = parseAKShareFinancialData(cached);
      }
    } else {
      const rawFinancial = await akshare.getFinancialIndicators(pureCode);
      if (rawFinancial) {
        dbManager.saveFinancialData(symbol, rawFinancial);
        fundamentalData = parseAKShareFinancialData(rawFinancial);
      }
    }

    // 5. 计算巴菲特评分
    let buffettResult: { score: number; details: string[]; summary: string } | null = null;
    if (fundamentalData) {
      buffettResult = getBuffettScoreDetails(fundamentalData);
    }

    // 6. 输出结果
    if (options.format === 'json') {
      outputJSON({
        symbol,
        name: quote.name,
        price: quote.price,
        changePercent: quote.changePercent,
        indicators,
        buffett: buffettResult,
        peTtm: quote.peTtm,
        pb: quote.pb,
        marketCap: quote.marketCap
      });
    } else if (options.format === 'telegram') {
      outputTelegram(symbol, quote, indicators, buffettResult);
    } else {
      outputText(symbol, quote, indicators, buffettResult);
    }

  } catch (error) {
    console.error('分析失败:', error);
  } finally {
    dbManager.close();
  }
}

function outputText(
  symbol: string,
  quote: any,
  indicators: any,
  buffett: { score: number; details: string[]; summary: string } | null
): void {
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`📊 ${quote.name} (${symbol}) 深度分析`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);

  // 基本信息
  console.log(`💰 实时行情`);
  console.log(`  当前价格: ¥${quote.price.toFixed(2)}`);
  console.log(`  涨跌幅: ${quote.changePercent >= 0 ? '+' : ''}${quote.changePercent.toFixed(2)}%`);
  if (quote.peTtm) console.log(`  市盈率(TTM): ${quote.peTtm.toFixed(2)}`);
  if (quote.pb) console.log(`  市净率: ${quote.pb.toFixed(2)}`);
  if (quote.marketCap) console.log(`  总市值: ¥${(quote.marketCap / 100000000).toFixed(2)}亿`);
  console.log();

  // 技术分析
  if (indicators) {
    console.log(indicators);
    console.log();
  }

  // 基本面分析
  if (buffett) {
    console.log(`📈 巴菲特价值投资分析`);
    console.log(`  综合评分: ${buffett.score}/10`);
    console.log(`  评级: ${buffett.summary}\n`);
    
    console.log(`  详细评分:`);
    buffett.details.forEach(detail => {
      console.log(`    ${detail}`);
    });
  } else {
    console.log('⚠️ 无法获取财务数据');
  }

  console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
}

function outputTelegram(
  symbol: string,
  quote: any,
  indicators: any,
  buffett: { score: number; details: string[]; summary: string } | null
): void {
  const changeEmoji = quote.changePercent >= 0 ? '🟢' : '🔴';
  
  console.log(`📊 **${quote.name}** (${symbol})`);
  console.log(`💰 ¥${quote.price.toFixed(2)} ${changeEmoji} ${quote.changePercent.toFixed(2)}%\n`);

  if (buffett) {
    const scoreEmoji = buffett.score >= 8 ? '✨' : buffett.score >= 6 ? '✅' : buffett.score >= 4 ? '⚠️' : '❌';
    console.log(`📈 **巴菲特评分: ${buffett.score}/10** ${scoreEmoji}`);
    console.log(`_${buffett.summary}_\n`);
    
    console.log(`*关键指标:*`);
    buffett.details.slice(0, 5).forEach(detail => {
      const emoji = detail.startsWith('✓') ? '✅' : '❌';
      console.log(`${emoji} ${detail.substring(2)}`);
    });
  }
}

function outputJSON(data: any): void {
  console.log(JSON.stringify(data, null, 2));
}

// 运行
const options = parseOptions();
analyzeStock(options);
