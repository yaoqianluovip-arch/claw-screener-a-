/**
 * Tushare Pro 数据适配器
 * 更稳定的 A 股数据源，需要注册获取 Token
 * 官网: https://tushare.pro
 */

import axios from 'axios';

export interface Stock {
  symbol: string;
  code: string;
  name: string;
  market: 'SH' | 'SZ' | 'BJ';
  marketType: '主板' | '创业板' | '科创板' | '北交所';
  industry?: string;
  listDate?: string;
  isST: boolean;
}

export interface PriceData {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;      // 手
  amount: number;      // 千元
  change?: number;
  pctChange?: number;
}

export interface RealTimeQuote {
  symbol: string;
  code: string;
  name: string;
  price: number;
  open: number;
  high: number;
  low: number;
  prevClose: number;
  change: number;
  changePercent: number;
  volume: number;
  amount: number;
  bidPrice?: number;
  askPrice?: number;
}

export interface FinancialData {
  // 利润表
  revenue: number;           // 营业收入
  operateProfit: number;     // 营业利润
  netProfit: number;         // 净利润
  
  // 资产负债表
  totalAssets: number;       // 总资产
  totalLiabilities: number;  // 总负债
  totalEquity: number;       // 股东权益
  cashAndEquiv: number;      // 货币资金
  inventory: number;         // 存货
  
  // 现金流量表
  operateCashFlow: number;   // 经营现金流
  investCashFlow: number;    // 投资现金流
  financeCashFlow: number;   // 筹资现金流
  
  // 财务指标
  roe: number;               // 净资产收益率
  roa: number;               // 总资产报酬率
  grossMargin: number;       // 毛利率
  netMargin: number;         // 净利率
  debtToAsset: number;       // 资产负债率
  currentRatio: number;      // 流动比率
}

/**
 * Tushare Pro 适配器
 */
export class TushareAdapter {
  private token: string;
  private baseURL: string = 'https://api.tushare.pro';
  private http: any;

  constructor(token: string) {
    this.token = token;
    this.http = axios.create({
      baseURL: this.baseURL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json'
      }
    });
  }

  /**
   * 通用 API 调用
   */
  private async callAPI(apiName: string, params: any = {}): Promise<any> {
    try {
      const response = await this.http.post('', {
        api_name: apiName,
        token: this.token,
        params: params,
        fields: ''
      });

      if (response.data.code !== 0) {
        throw new Error(`API Error: ${response.data.msg}`);
      }

      return response.data.data;
    } catch (error: any) {
      console.error(`Tushare API 调用失败 (${apiName}):`, error.message);
      throw error;
    }
  }

  /**
   * 获取股票基础信息
   */
  async getStockList(): Promise<Stock[]> {
    const data = await this.callAPI('stock_basic', {
      exchange: '',
      list_status: 'L'  // L: 上市, D: 退市, P: 暂停上市
    });

    return data.items.map((item: any[]) => {
      const [
        tsCode, symbol, name, area, industry, fullname, enname, cnspell,
        market, exchange, currType, listStatus, listDate, delistDate, isHs
      ] = item;

      // 判断市场类型
      let marketType: '主板' | '创业板' | '科创板' | '北交所' = '主板';
      if (symbol.startsWith('688')) marketType = '科创板';
      else if (symbol.startsWith('300') || symbol.startsWith('301')) marketType = '创业板';
      else if (symbol.startsWith('8') || symbol.startsWith('4')) marketType = '北交所';

      return {
        symbol: tsCode,
        code: symbol,
        name,
        market: exchange === 'SSE' ? 'SH' : exchange === 'SZSE' ? 'SZ' : 'BJ',
        marketType,
        industry,
        listDate,
        isST: name.includes('ST') || name.includes('*ST')
      };
    });
  }

  /**
   * 获取日线数据
   */
  async getDailyData(tsCode: string, startDate?: string, endDate?: string): Promise<PriceData[]> {
    const params: any = {
      ts_code: tsCode,
      limit: 120  // 获取最近120天
    };
    
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;

    const data = await this.callAPI('daily', params);

    return data.items.map((item: any[]) => ({
      date: item[1],
      open: item[2],
      high: item[3],
      low: item[4],
      close: item[5],
      volume: item[9],   // 手
      amount: item[10],  // 千元
      change: item[6],
      pctChange: item[7]
    })).reverse(); // 按日期正序
  }

  /**
   * 获取实时行情（使用每日指标接口）
   */
  async getDailyQuote(tsCode: string): Promise<RealTimeQuote | null> {
    try {
      const data = await this.callAPI('daily_basic', {
        ts_code: tsCode,
        limit: 1
      });

      if (!data.items || data.items.length === 0) return null;

      const item = data.items[0];
      // daily_basic 返回: ts_code, trade_date, close, turnover_rate, turnover_rate_f, volume_ratio, pe, pe_ttm, pb, ps, ps_ttm, dv_ratio, dv_ttm, total_share, float_share, free_share, total_mv, circ_mv
      
      return {
        symbol: item[0],
        code: item[0].split('.')[0],
        name: '', // daily_basic 不返回名称
        price: item[2],
        open: 0,  // 需要单独获取
        high: 0,
        low: 0,
        prevClose: 0,
        change: 0,
        changePercent: 0,
        volume: 0,
        amount: 0
      };
    } catch (error) {
      console.error(`获取 ${tsCode} 行情失败:`, error);
      return null;
    }
  }

  /**
   * 获取财务指标数据
   */
  async getFinancialIndicators(tsCode: string): Promise<any> {
    const data = await this.callAPI('fina_indicator', {
      ts_code: tsCode,
      limit: 4  // 最近4个季度
    });

    if (!data.items || data.items.length === 0) return null;

    // 返回最新的数据
    const latest = data.items[0];
    return {
      // 盈利能力
      roe: latest[3],           // 净资产收益率
      roa: latest[7],           // 总资产报酬率
      grossMargin: latest[17],  // 销售毛利率
      netMargin: latest[18],    // 销售净利率
      
      // 偿债能力
      debtToAsset: latest[37],  // 资产负债率
      currentRatio: latest[38], // 流动比率
      
      // 运营能力
      assetTurnover: latest[42], // 总资产周转率
      
      // 现金流
      operateCashFlow: latest[47], // 经营活动现金流
      
      // 成长能力
      revenueGrowth: latest[23],   // 营收增长率
      profitGrowth: latest[24]     // 净利润增长率
    };
  }

  /**
   * 获取资产负债表
   */
  async getBalanceSheet(tsCode: string): Promise<any> {
    const data = await this.callAPI('balancesheet', {
      ts_code: tsCode,
      limit: 1
    });

    if (!data.items || data.items.length === 0) return null;

    const item = data.items[0];
    return {
      totalAssets: item[8],        // 总资产
      totalLiabilities: item[43],  // 总负债
      totalEquity: item[66],       // 股东权益
      cashAndEquiv: item[10],      // 货币资金
      inventory: item[18],         // 存货
      shortTermDebt: item[44],     // 短期借款
      longTermDebt: item[52]       // 长期借款
    };
  }

  /**
   * 获取沪深300成分股
   */
  async getHS300List(): Promise<Stock[]> {
    const data = await this.callAPI('index_weight', {
      index_code: '000300.SH',
      limit: 300
    });

    // 获取成分股代码列表
    const tsCodes = data.items.map((item: any[]) => item[1]);
    
    // 获取这些股票的详细信息
    const allStocks = await this.getStockList();
    return allStocks.filter(s => tsCodes.includes(s.symbol));
  }

  /**
   * 获取股票名称
   */
  async getStockName(tsCode: string): Promise<string> {
    const stocks = await this.getStockList();
    const stock = stocks.find(s => s.symbol === tsCode);
    return stock?.name || tsCode;
  }
}

// 导出单例工厂函数
export function createTushareAdapter(token?: string): TushareAdapter {
  const apiToken = token || process.env.TUSHARE_TOKEN;
  if (!apiToken) {
    throw new Error('请提供 Tushare Token，或设置 TUSHARE_TOKEN 环境变量');
  }
  return new TushareAdapter(apiToken);
}

// 默认导出
export default TushareAdapter;
