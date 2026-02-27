import axios from 'axios';

export interface Stock {
  symbol: string;
  name: string;
  market: string;  // SH/SZ/BJ
  industry?: string;
}

export interface PriceData {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  turnover?: number;
}

export interface RealTimeQuote {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  turnover: number;
  peTtm?: number;
  pb?: number;
  marketCap?: number;
}

/**
 * AKShare 数据适配器
 * 通过 HTTP 接口调用 AKShare 获取 A 股数据
 */
export class AKShareAdapter {
  private baseURL: string;

  constructor(baseURL: string = 'http://localhost:8080') {
    this.baseURL = baseURL;
  }

  /**
   * 获取 A 股所有股票列表
   */
  async getStockList(): Promise<Stock[]> {
    try {
      // 使用东方财富数据获取 A 股列表
      const response = await axios.get(`${this.baseURL}/api/public/stock_zh_a_spot_em`);
      const data = response.data;
      
      return data.map((item: any) => ({
        symbol: item.代码,
        name: item.名称,
        market: item.代码.endsWith('SH') ? 'SH' : 'SZ',
        industry: item.所属行业
      }));
    } catch (error) {
      console.error('获取股票列表失败:', error);
      return [];
    }
  }

  /**
   * 获取沪深300成分股
   */
  async getHS300List(): Promise<Stock[]> {
    try {
      const response = await axios.get(`${this.baseURL}/api/public/index_stock_cons_weight_csindex`, {
        params: { symbol: '000300' }
      });
      return response.data.map((item: any) => ({
        symbol: item.成分券代码,
        name: item.成分券名称,
        market: item.成分券代码.startsWith('6') ? 'SH' : 'SZ'
      }));
    } catch (error) {
      console.error('获取沪深300失败:', error);
      return [];
    }
  }

  /**
   * 获取个股历史行情
   */
  async getHistoryData(symbol: string, period: string = 'daily', startDate?: string, endDate?: string): Promise<PriceData[]> {
    try {
      const response = await axios.get(`${this.baseURL}/api/public/stock_zh_a_hist`, {
        params: {
          symbol,
          period,
          start_date: startDate,
          end_date: endDate,
          adjust: 'qfq'  // 前复权
        }
      });
      
      return response.data.map((item: any) => ({
        date: item.日期,
        open: item.开盘,
        high: item.最高,
        low: item.最低,
        close: item.收盘,
        volume: item.成交量,
        turnover: item.成交额
      }));
    } catch (error) {
      console.error(`获取 ${symbol} 历史数据失败:`, error);
      return [];
    }
  }

  /**
   * 获取实时行情
   */
  async getRealTimeQuote(symbol: string): Promise<RealTimeQuote | null> {
    try {
      const response = await axios.get(`${this.baseURL}/api/public/stock_zh_a_spot_em`);
      const data = response.data.find((item: any) => item.代码 === symbol);
      
      if (!data) return null;

      return {
        symbol: data.代码,
        name: data.名称,
        price: data.最新价,
        change: data.涨跌额,
        changePercent: data.涨跌幅,
        volume: data.成交量,
        turnover: data.成交额,
        peTtm: data.市盈率,
        pb: data.市净率,
        marketCap: data.总市值
      };
    } catch (error) {
      console.error(`获取 ${symbol} 实时行情失败:`, error);
      return null;
    }
  }

  /**
   * 获取财务数据
   */
  async getFinancialData(symbol: string): Promise<any> {
    try {
      const response = await axios.get(`${this.baseURL}/api/public/stock_financial_report_em`, {
        params: { symbol }
      });
      return response.data;
    } catch (error) {
      console.error(`获取 ${symbol} 财务数据失败:`, error);
      return null;
    }
  }

  /**
   * 获取主要财务指标
   */
  async getFinancialIndicators(symbol: string): Promise<any> {
    try {
      const response = await axios.get(`${this.baseURL}/api/public/stock_financial_analysis_em`, {
        params: { symbol }
      });
      return response.data;
    } catch (error) {
      console.error(`获取 ${symbol} 财务指标失败:`, error);
      return null;
    }
  }
}

// 导出单例
export const akshare = new AKShareAdapter();
