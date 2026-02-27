#!/usr/bin/env node
/**
 * Tushare Pro 测试脚本
 * 使用 Node.js 直接运行
 */

const https = require('https');

// Tushare Token（用户需要替换为自己的）
const TUSHARE_TOKEN = process.env.TUSHARE_TOKEN || 'your_token_here';

/**
 * 调用 Tushare API
 */
function callTushareAPI(apiName, params = {}) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      api_name: apiName,
      token: TUSHARE_TOKEN,
      params: params,
      fields: ''
    });

    const options = {
      hostname: 'api.tushare.pro',
      port: 443,
      path: '/',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          const jsonData = JSON.parse(data);
          if (jsonData.code !== 0) {
            reject(new Error(jsonData.msg));
          } else {
            resolve(jsonData.data);
          }
        } catch (e) {
          reject(e);
        }
      });
    });

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

/**
 * 测试获取股票列表
 */
async function testStockList() {
  console.log('📊 测试获取股票列表...\n');
  
  try {
    const data = await callTushareAPI('stock_basic', {
      exchange: '',
      list_status: 'L',
      limit: 10
    });

    console.log(`✅ 成功获取 ${data.items.length} 只股票\n`);
    console.log('前10只股票:');
    
    data.items.forEach((item, i) => {
      const [tsCode, symbol, name, area, industry] = item;
      console.log(`  ${i + 1}. ${name} (${tsCode}) - ${industry || 'N/A'}`);
    });
    
    return true;
  } catch (error) {
    console.error('❌ 获取失败:', error.message);
    if (error.message.includes('token')) {
      console.log('\n💡 提示: 请设置 TUSHARE_TOKEN 环境变量');
      console.log('   获取 Token: https://tushare.pro/register');
    }
    return false;
  }
}

/**
 * 测试获取日线数据
 */
async function testDailyData() {
  console.log('\n📈 测试获取日线数据（平安银行）...\n');
  
  try {
    const data = await callTushareAPI('daily', {
      ts_code: '000001.SZ',
      limit: 5
    });

    console.log(`✅ 成功获取 ${data.items.length} 天数据\n`);
    console.log('最近5个交易日:');
    
    data.items.forEach((item) => {
      const [tsCode, tradeDate, open, high, low, close, preClose, change, pctChange, vol, amount] = item;
      console.log(`  ${tradeDate}: 开${open.toFixed(2)} 收${close.toFixed(2)} 涨${pctChange.toFixed(2)}%`);
    });
    
    return true;
  } catch (error) {
    console.error('❌ 获取失败:', error.message);
    return false;
  }
}

/**
 * 测试获取财务指标
 */
async function testFinancialData() {
  console.log('\n💰 测试获取财务指标（贵州茅台）...\n');
  
  try {
    const data = await callTushareAPI('fina_indicator', {
      ts_code: '600519.SH',
      limit: 1
    });

    if (data.items && data.items.length > 0) {
      const item = data.items[0];
      console.log('✅ 成功获取财务指标\n');
      console.log('关键指标:');
      console.log(`  ROE: ${item[3]?.toFixed(2) || 'N/A'}%`);
      console.log(`  毛利率: ${item[17]?.toFixed(2) || 'N/A'}%`);
      console.log(`  净利率: ${item[18]?.toFixed(2) || 'N/A'}%`);
      console.log(`  资产负债率: ${item[37]?.toFixed(2) || 'N/A'}%`);
    }
    
    return true;
  } catch (error) {
    console.error('❌ 获取失败:', error.message);
    return false;
  }
}

/**
 * 运行所有测试
 */
async function runTests() {
  console.log('╔════════════════════════════════════════╗');
  console.log('║     Tushare Pro 数据接口测试           ║');
  console.log('╚════════════════════════════════════════╝\n');
  
  if (TUSHARE_TOKEN === 'your_token_here') {
    console.log('⚠️  未设置 TUSHARE_TOKEN 环境变量\n');
    console.log('请执行以下步骤:');
    console.log('  1. 访问 https://tushare.pro/register 注册账号');
    console.log('  2. 获取 Token');
    console.log('  3. 设置环境变量: export TUSHARE_TOKEN=your_token\n');
    return;
  }

  const results = {
    stockList: await testStockList(),
    dailyData: await testDailyData(),
    financialData: await testFinancialData()
  };

  console.log('\n╔════════════════════════════════════════╗');
  console.log('║     测试结果汇总                       ║');
  console.log('╚════════════════════════════════════════╝\n');

  console.log(`股票列表: ${results.stockList ? '✅ 通过' : '❌ 失败'}`);
  console.log(`日线数据: ${results.dailyData ? '✅ 通过' : '❌ 失败'}`);
  console.log(`财务指标: ${results.financialData ? '✅ 通过' : '❌ 失败'}`);

  const allPassed = results.stockList && results.dailyData && results.financialData;
  console.log(`\n总体: ${allPassed ? '✅ 所有测试通过' : '⚠️ 部分测试失败'}`);
}

runTests();
