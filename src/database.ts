/**
 * SQLite 数据库缓存管理
 * 用于缓存股价数据和基本面数据，减少API调用
 */

import { Database } from 'sql.js';
import { PriceData } from './data/akshareAdapter.js';

export class DatabaseManager {
  private db: Database | null = null;
  private dbPath: string;

  constructor(dbPath: string = 'stock_cache.db') {
    this.dbPath = dbPath;
  }

  /**
   * 初始化数据库
   */
  async init(): Promise<void> {
    try {
      // 创建内存数据库（sql.js 默认）
      this.db = new Database();
      
      // 创建价格数据表
      this.db.run(`
        CREATE TABLE IF NOT EXISTS price_data (
          symbol TEXT NOT NULL,
          date TEXT NOT NULL,
          open REAL,
          high REAL,
          low REAL,
          close REAL,
          volume REAL,
          turnover REAL,
          updated_at INTEGER,
          PRIMARY KEY (symbol, date)
        )
      `);

      // 创建财务数据表
      this.db.run(`
        CREATE TABLE IF NOT EXISTS financial_data (
          symbol TEXT PRIMARY KEY,
          data TEXT,
          updated_at INTEGER
        )
      `);

      // 创建股票基本信息表
      this.db.run(`
        CREATE TABLE IF NOT EXISTS stock_info (
          symbol TEXT PRIMARY KEY,
          name TEXT,
          market TEXT,
          industry TEXT,
          updated_at INTEGER
        )
      `);

      console.log('数据库初始化成功');
    } catch (error) {
      console.error('数据库初始化失败:', error);
      throw error;
    }
  }

  /**
   * 保存价格数据
   */
  savePriceData(symbol: string, data: PriceData[]): void {
    if (!this.db) throw new Error('数据库未初始化');

    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO price_data 
      (symbol, date, open, high, low, close, volume, turnover, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const now = Date.now();
    for (const item of data) {
      stmt.run([
        symbol,
        item.date,
        item.open,
        item.high,
        item.low,
        item.close,
        item.volume,
        item.turnover || 0,
        now
      ]);
    }
    stmt.free();
  }

  /**
   * 获取价格数据
   */
  getPriceData(symbol: string, days: number = 60): PriceData[] {
    if (!this.db) throw new Error('数据库未初始化');

    const stmt = this.db.prepare(`
      SELECT date, open, high, low, close, volume, turnover
      FROM price_data
      WHERE symbol = ?
      ORDER BY date DESC
      LIMIT ?
    `);

    const results: PriceData[] = [];
    stmt.bind([symbol, days]);
    while (stmt.step()) {
      const row = stmt.getAsObject();
      results.push({
        date: row.date as string,
        open: row.open as number,
        high: row.high as number,
        low: row.low as number,
        close: row.close as number,
        volume: row.volume as number,
        turnover: row.turnover as number
      });
    }
    stmt.free();

    return results.reverse(); // 按日期正序
  }

  /**
   * 检查价格数据是否存在且未过期
   */
  isPriceDataValid(symbol: string, ttlHours: number = 24): boolean {
    if (!this.db) return false;

    const stmt = this.db.prepare(`
      SELECT MAX(updated_at) as last_update
      FROM price_data
      WHERE symbol = ?
    `);
    
    stmt.bind([symbol]);
    if (!stmt.step()) {
      stmt.free();
      return false;
    }

    const row = stmt.getAsObject();
    stmt.free();

    if (!row.last_update) return false;

    const lastUpdate = row.last_update as number;
    const ttl = ttlHours * 60 * 60 * 1000;
    return (Date.now() - lastUpdate) < ttl;
  }

  /**
   * 保存财务数据
   */
  saveFinancialData(symbol: string, data: any): void {
    if (!this.db) throw new Error('数据库未初始化');

    this.db.run(`
      INSERT OR REPLACE INTO financial_data (symbol, data, updated_at)
      VALUES (?, ?, ?)
    `, [symbol, JSON.stringify(data), Date.now()]);
  }

  /**
   * 获取财务数据
   */
  getFinancialData(symbol: string): any | null {
    if (!this.db) throw new Error('数据库未初始化');

    const stmt = this.db.prepare(`
      SELECT data FROM financial_data WHERE symbol = ?
    `);
    
    stmt.bind([symbol]);
    if (!stmt.step()) {
      stmt.free();
      return null;
    }

    const row = stmt.getAsObject();
    stmt.free();

    try {
      return JSON.parse(row.data as string);
    } catch {
      return null;
    }
  }

  /**
   * 检查财务数据是否有效
   */
  isFinancialDataValid(symbol: string, ttlDays: number = 7): boolean {
    if (!this.db) return false;

    const stmt = this.db.prepare(`
      SELECT updated_at FROM financial_data WHERE symbol = ?
    `);
    
    stmt.bind([symbol]);
    if (!stmt.step()) {
      stmt.free();
      return false;
    }

    const row = stmt.getAsObject();
    stmt.free();

    if (!row.updated_at) return false;

    const ttl = ttlDays * 24 * 60 * 60 * 1000;
    return (Date.now() - (row.updated_at as number)) < ttl;
  }

  /**
   * 获取缓存统计
   */
  getCacheStats(): {
    priceDataCount: number;
    financialDataCount: number;
    stockInfoCount: number;
  } {
    if (!this.db) {
      return { priceDataCount: 0, financialDataCount: 0, stockInfoCount: 0 };
    }

    const getCount = (table: string): number => {
      const stmt = this.db!.prepare(`SELECT COUNT(*) as count FROM ${table}`);
      stmt.step();
      const row = stmt.getAsObject();
      stmt.free();
      return row.count as number;
    };

    return {
      priceDataCount: getCount('price_data'),
      financialDataCount: getCount('financial_data'),
      stockInfoCount: getCount('stock_info')
    };
  }

  /**
   * 清除过期缓存
   */
  clearExpiredCache(priceTtlHours: number = 48, financialTtlDays: number = 14): void {
    if (!this.db) return;

    const priceTtl = priceTtlHours * 60 * 60 * 1000;
    const financialTtl = financialTtlDays * 24 * 60 * 60 * 1000;
    const now = Date.now();

    this.db.run(`
      DELETE FROM price_data WHERE updated_at < ?
    `, [now - priceTtl]);

    this.db.run(`
      DELETE FROM financial_data WHERE updated_at < ?
    `, [now - financialTtl]);

    console.log('过期缓存已清除');
  }

  /**
   * 导出数据库到文件
   */
  exportToFile(path: string): void {
    if (!this.db) throw new Error('数据库未初始化');
    
    const data = this.db.export();
    // 使用 Bun 写入文件
    Bun.write(path, data);
  }

  /**
   * 从文件导入数据库
   */
  async importFromFile(path: string): Promise<void> {
    const file = await Bun.file(path).arrayBuffer();
    const data = new Uint8Array(file);
    
    if (this.db) {
      this.db.close();
    }
    
    this.db = new Database(data);
    console.log('数据库已从文件导入');
  }

  /**
   * 关闭数据库
   */
  close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }
}

// 导出单例
export const dbManager = new DatabaseManager();
