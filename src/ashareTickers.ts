/**
 * A股股票池管理
 * 支持全A股、沪深300、中证500、创业板、科创板等
 */

import { akshare } from './data/akshareAdapter.js';

export interface Stock {
  symbol: string;        // 股票代码，如 000001.SZ
  code: string;          // 纯代码，如 000001
  name: string;          // 股票名称
  market: 'SH' | 'SZ' | 'BJ';  // 交易所
  marketType: '主板' | '创业板' | '科创板' | '北交所';
  industry?: string;     // 所属行业
  isST: boolean;         // 是否ST
  listDate?: string;     // 上市日期
}

// 市场类型映射
const MARKET_TYPE_MAP: Record<string, '主板' | '创业板' | '科创板' | '北交所'> = {
  // 上海主板：60开头
  '60': '主板',
  // 上海科创板：688开头
  '688': '科创板',
  // 深圳主板：000开头
  '000': '主板',
  // 深圳中小板（已合并）：002开头
  '002': '主板',
  // 深圳创业板：300开头
  '300': '创业板',
  // 北京交易所：8开头或4开头
  '8': '北交所',
  '4': '北交所',
};

/**
 * 判断股票所属市场类型
 * @param code 股票代码
 * @returns 市场类型
 */
export function getMarketType(code: string): '主板' | '创业板' | '科创板' | '北交所' {
  if (code.startsWith('688')) return '科创板';
  if (code.startsWith('300')) return '创业板';
  if (code.startsWith('8') || code.startsWith('4')) return '北交所';
  if (code.startsWith('60') || code.startsWith('000') || code.startsWith('002')) return '主板';
  return '主板'; // 默认
}

/**
 * 判断交易所
 * @param code 股票代码
 * @returns 交易所
 */
export function getExchange(code: string): 'SH' | 'SZ' | 'BJ' {
  if (code.startsWith('6') || code.startsWith('688')) return 'SH';
  if (code.startsWith('8') || code.startsWith('4')) return 'BJ';
  return 'SZ';
}

/**
 * 格式化股票代码为 AKShare 格式
 * @param code 股票代码
 * @returns 格式化后的代码（如 000001）
 */
export function formatCode(code: string): string {
  // 移除后缀
  return code.replace(/\.SH$|\.SZ$|\.BJ$/i, '');
}

/**
 * 添加交易所后缀
 * @param code 股票代码
 * @returns 带后缀的代码（如 000001.SZ）
 */
export function addExchangeSuffix(code: string): string {
  const pureCode = formatCode(code);
  const exchange = getExchange(pureCode);
  return `${pureCode}.${exchange}`;
}

/**
 * 获取全A股列表
 * @returns 股票列表
 */
export async function getAllAStocks(): Promise<Stock[]> {
  try {
    const stocks = await akshare.getStockList();
    return stocks.map(s => ({
      symbol: addExchangeSuffix(s.symbol),
      code: formatCode(s.symbol),
      name: s.name,
      market: getExchange(s.symbol),
      marketType: getMarketType(s.symbol),
      industry: s.industry,
      isST: s.name.includes('ST') || s.name.includes('*ST'),
    }));
  } catch (error) {
    console.error('获取A股列表失败:', error);
    return [];
  }
}

/**
 * 获取沪深300成分股
 * @returns 股票列表
 */
export async function getHS300Stocks(): Promise<Stock[]> {
  try {
    const stocks = await akshare.getHS300List();
    return stocks.map(s => ({
      symbol: addExchangeSuffix(s.symbol),
      code: formatCode(s.symbol),
      name: s.name,
      market: getExchange(s.symbol),
      marketType: getMarketType(s.symbol),
      isST: s.name.includes('ST'),
    }));
  } catch (error) {
    console.error('获取沪深300失败:', error);
    return [];
  }
}

/**
 * 按市场类型筛选股票
 * @param stocks 股票列表
 * @param marketType 市场类型
 * @returns 筛选后的列表
 */
export function filterByMarketType(
  stocks: Stock[],
  marketType: '主板' | '创业板' | '科创板' | '北交所'
): Stock[] {
  return stocks.filter(s => s.marketType === marketType);
}

/**
 * 按交易所筛选股票
 * @param stocks 股票列表
 * @param market 交易所
 * @returns 筛选后的列表
 */
export function filterByExchange(
  stocks: Stock[],
  market: 'SH' | 'SZ' | 'BJ'
): Stock[] {
  return stocks.filter(s => s.market === market);
}

/**
 * 排除ST股票
 * @param stocks 股票列表
 * @returns 筛选后的列表
 */
export function excludeST(stocks: Stock[]): Stock[] {
  return stocks.filter(s => !s.isST);
}

/**
 * 按行业筛选股票
 * @param stocks 股票列表
 * @param industry 行业名称
 * @returns 筛选后的列表
 */
export function filterByIndustry(stocks: Stock[], industry: string): Stock[] {
  return stocks.filter(s => 
    s.industry?.toLowerCase().includes(industry.toLowerCase())
  );
}

/**
 * 搜索股票
 * @param stocks 股票列表
 * @param keyword 关键词（代码或名称）
 * @returns 匹配的股票
 */
export function searchStocks(stocks: Stock[], keyword: string): Stock[] {
  const lowerKeyword = keyword.toLowerCase();
  return stocks.filter(s => 
    s.code.includes(keyword) ||
    s.name.toLowerCase().includes(lowerKeyword)
  );
}

/**
 * 获取指定股票信息
 * @param stocks 股票列表
 * @param symbol 股票代码
 * @returns 股票信息或null
 */
export function getStockBySymbol(stocks: Stock[], symbol: string): Stock | null {
  const formattedSymbol = addExchangeSuffix(symbol);
  return stocks.find(s => s.symbol === formattedSymbol) || null;
}

/**
 * 获取市场统计信息
 * @param stocks 股票列表
 * @returns 统计信息
 */
export function getMarketStats(stocks: Stock[]): {
  total: number;
  byMarket: Record<string, number>;
  byMarketType: Record<string, number>;
  stCount: number;
} {
  const stats = {
    total: stocks.length,
    byMarket: { SH: 0, SZ: 0, BJ: 0 },
    byMarketType: { '主板': 0, '创业板': 0, '科创板': 0, '北交所': 0 },
    stCount: 0
  };

  for (const stock of stocks) {
    stats.byMarket[stock.market]++;
    stats.byMarketType[stock.marketType]++;
    if (stock.isST) stats.stCount++;
  }

  return stats;
}

/**
 * 打印市场统计
 * @param stocks 股票列表
 */
export function printMarketStats(stocks: Stock[]): void {
  const stats = getMarketStats(stocks);
  
  console.log(`
📊 A股市场统计
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
总股票数: ${stats.total}

📈 按交易所分布:
  上海证券交易所: ${stats.byMarket.SH} 只
  深圳证券交易所: ${stats.byMarket.SZ} 只
  北京证券交易所: ${stats.byMarket.BJ} 只

🏢 按市场类型分布:
  主板: ${stats.byMarketType['主板']} 只
  创业板: ${stats.byMarketType['创业板']} 只
  科创板: ${stats.byMarketType['科创板']} 只
  北交所: ${stats.byMarketType['北交所']} 只

⚠️ ST股票: ${stats.stCount} 只
`);
}

// 缓存
let stockCache: Stock[] | null = null;
let cacheTime: number = 0;
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24小时

/**
 * 获取股票列表（带缓存）
 * @param useCache 是否使用缓存
 * @returns 股票列表
 */
export async function getStocksWithCache(useCache: boolean = true): Promise<Stock[]> {
  const now = Date.now();
  
  if (useCache && stockCache && (now - cacheTime) < CACHE_TTL) {
    console.log('使用缓存的股票列表');
    return stockCache;
  }

  console.log('正在获取最新股票列表...');
  stockCache = await getAllAStocks();
  cacheTime = now;
  return stockCache;
}

/**
 * 清除缓存
 */
export function clearStockCache(): void {
  stockCache = null;
  cacheTime = 0;
}
