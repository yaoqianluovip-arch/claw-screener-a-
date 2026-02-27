/**
 * A股数据获取 - 备用方案
 * 使用东方财富/同花顺公开 API，无需 AKShare
 */

// 使用 fetch 替代 axios（Node.js 18+ 原生支持）
const fetch = globalThis.fetch || require('node-fetch');

/**
 * 获取A股列表
 */
export async function getStockList(): Promise<any[]> {
  try {
    // 东方财富 API
    const url = 'https://push2.eastmoney.com/api/qt/clist/get?pn=1&pz=5000&po=1&np=1&fltt=2&invt=2&fid=f12&fs=m:0+t:6,m:0+t:13,m:1+t:2,m:1+t:23&fields=f12,f13,f14,f20,f21,f23,f24,f25,f26,f33,f34,f35,f36,f37,f38,f39,f40,f41,f42,f43,f44,f45,f46,f47,f48,f49,f50,f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61,f62,f63,f64,f65,f66,f67,f68,f69,f70,f71,f72,f73,f74,f75,f76,f77,f78,f79,f80,f81,f82,f83,f84,f85,f86,f87,f88,f89,f90,f91';
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    
    const data = await response.json();
    
    if (data.data && data.data.diff) {
      return data.data.diff.map((item: any) => ({
        symbol: item.f12,
        name: item.f14,
        market: item.f13 === '1' ? 'SH' : 'SZ',
        price: item.f43,
        changePercent: item.f170,
        peTtm: item.f162,
        pb: item.f23,
        marketCap: item.f20,
        volume: item.f50,
        turnover: item.f51
      }));
    }
    
    return [];
  } catch (error) {
    console.error('获取股票列表失败:', error);
    return [];
  }
}

/**
 * 获取个股历史数据
 */
export async function getStockHistory(symbol: string): Promise<any[]> {
  try {
    const code = symbol.replace(/\.SH$|\.SZ$/i, '');
    const market = symbol.endsWith('SH') ? '1' : '0';
    
    // 东方财富历史数据 API
    const url = `https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=${market}.${code}&fields1=f1,f2,f3,f4,f5,f6,f7,f8,f9,f10,f11,f12,f13&fields2=f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61&klt=101&fqt=1&end=20500101&lmt=120`;
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    
    const data = await response.json();
    
    if (data.data && data.data.klines) {
      return data.data.klines.map((line: string) => {
        const [date, open, close, high, low, volume, turnover, amplitude, changePercent, changeAmount, turnoverRate] = line.split(',');
        return {
          date,
          open: parseFloat(open),
          close: parseFloat(close),
          high: parseFloat(high),
          low: parseFloat(low),
          volume: parseFloat(volume),
          turnover: parseFloat(turnover),
          changePercent: parseFloat(changePercent)
        };
      });
    }
    
    return [];
  } catch (error) {
    console.error(`获取 ${symbol} 历史数据失败:`, error);
    return [];
  }
}

/**
 * 获取个股实时行情
 */
export async function getStockQuote(symbol: string): Promise<any | null> {
  try {
    const code = symbol.replace(/\.SH$|\.SZ$/i, '');
    const market = symbol.endsWith('SH') ? '1' : '0';
    
    const url = `https://push2.eastmoney.com/api/qt/stock/get?secid=${market}.${code}&fields=f43,f44,f45,f46,f47,f48,f49,f50,f51,f52,f57,f58,f60,f162,f163,f164,f165,f166,f167,f168,f169,f170,f171,f172,f173,f177`;
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    
    const data = await response.json();
    
    if (data.data) {
      const d = data.data;
      return {
        symbol: code,
        name: d.f58,
        price: d.f43,
        open: d.f46,
        high: d.f44,
        low: d.f45,
        prevClose: d.f60,
        change: d.f169,
        changePercent: d.f170,
        volume: d.f47,
        turnover: d.f48,
        peTtm: d.f162,
        pb: d.f163,
        marketCap: d.f20
      };
    }
    
    return null;
  } catch (error) {
    console.error(`获取 ${symbol} 实时行情失败:`, error);
    return null;
  }
}

// 测试函数
export async function testDataAPI(): Promise<void> {
  console.log('🧪 测试 A股数据接口...\n');
  
  // 测试1: 获取股票列表
  console.log('1. 获取股票列表（前5只）...');
  const stocks = await getStockList();
  if (stocks.length > 0) {
    console.log(`✅ 成功获取 ${stocks.length} 只股票\n`);
    console.log('前5只股票:');
    stocks.slice(0, 5).forEach((stock, i) => {
      console.log(`  ${i + 1}. ${stock.name} (${stock.symbol}) - ¥${stock.price} ${stock.changePercent}%`);
    });
  } else {
    console.log('❌ 获取失败\n');
  }
  
  // 测试2: 获取个股历史数据
  console.log('\n2. 获取个股历史数据（平安银行）...');
  const history = await getStockHistory('000001.SZ');
  if (history.length > 0) {
    console.log(`✅ 成功获取 ${history.length} 天数据`);
    console.log(`  最新: ${history[history.length - 1].date} 收盘: ¥${history[history.length - 1].close}`);
  } else {
    console.log('❌ 获取失败');
  }
  
  // 测试3: 获取实时行情
  console.log('\n3. 获取实时行情（贵州茅台）...');
  const quote = await getStockQuote('600519.SH');
  if (quote) {
    console.log(`✅ 成功获取行情`);
    console.log(`  ${quote.name} (${quote.symbol})`);
    console.log(`  价格: ¥${quote.price} ${quote.changePercent}%`);
    console.log(`  PE: ${quote.peTtm} PB: ${quote.pb}`);
  } else {
    console.log('❌ 获取失败');
  }
}

// 如果直接运行此文件
if (require.main === module) {
  testDataAPI();
}
