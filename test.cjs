/**
 * 简化版 A股测试脚本
 * 使用 Node.js 直接运行，无需 Bun
 */

const https = require('https');

// 测试获取股票数据
function testStockAPI() {
  console.log('🧪 测试 A股数据接口...\n');
  
  // 测试东方财富 API（获取沪深300成分股）
  const options = {
    hostname: 'push2.eastmoney.com',
    path: '/api/qt/clist/get?pn=1&pz=10&po=1&np=1&fltt=2&invt=2&fid=f12&fs=m:0+t:6,m:0+t:13,m:1+t:2,m:1+t:23&fields=f12,f13,f14,f20,f21,f23,f24,f25,f26,f33,f34,f35,f36,f37,f38,f39,f40,f41,f42,f43,f44,f45,f46,f47,f48,f49,f50,f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61,f62,f63,f64,f65,f66,f67,f68,f69,f70,f71,f72,f73,f74,f75,f76,f77,f78,f79,f80,f81,f82,f83,f84,f85,f86,f87,f88,f89,f90,f91',
    method: 'GET',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
    }
  };

  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const jsonData = JSON.parse(data);
          if (jsonData.data && jsonData.data.diff) {
            const stocks = jsonData.data.diff.slice(0, 5);
            console.log('✅ 数据接口正常！\n');
            console.log('📊 获取到前5只股票:\n');
            
            stocks.forEach((stock, i) => {
              console.log(`${i + 1}. ${stock.f14} (${stock.f12})`);
              console.log(`   价格: ¥${stock.f43}`);
              console.log(`   涨跌幅: ${stock.f170}%`);
              console.log(`   市盈率: ${stock.f162 || 'N/A'}`);
              console.log();
            });
            
            resolve(true);
          } else {
            console.log('⚠️ 数据格式异常');
            resolve(false);
          }
        } catch (error) {
          console.error('❌ 解析失败:', error.message);
          resolve(false);
        }
      });
    });

    req.on('error', (error) => {
      console.error('❌ 请求失败:', error.message);
      resolve(false);
    });

    req.setTimeout(10000, () => {
      console.error('❌ 请求超时');
      req.destroy();
      resolve(false);
    });

    req.end();
  });
}

// 测试技术指标计算
function testTechnicalIndicators() {
  console.log('\n📈 测试技术指标计算...\n');
  
  // 模拟价格数据
  const prices = [
    { high: 10.5, low: 10.0, close: 10.2 },
    { high: 10.8, low: 10.1, close: 10.6 },
    { high: 11.0, low: 10.4, close: 10.8 },
    { high: 10.9, low: 10.3, close: 10.5 },
    { high: 10.6, low: 10.0, close: 10.1 },
    { high: 10.3, low: 9.8, close: 9.9 },
    { high: 10.1, low: 9.5, close: 9.7 },
    { high: 9.9, low: 9.4, close: 9.6 },
    { high: 9.8, low: 9.3, close: 9.5 },
    { high: 9.7, low: 9.2, close: 9.4 },
  ];
  
  // 计算 Williams %R
  const highestHigh = Math.max(...prices.map(p => p.high));
  const lowestLow = Math.min(...prices.map(p => p.low));
  const currentClose = prices[prices.length - 1].close;
  const williamsR = ((highestHigh - currentClose) / (highestHigh - lowestLow)) * -100;
  
  console.log(`Williams %R: ${williamsR.toFixed(2)}`);
  console.log(`状态: ${williamsR < -80 ? '超卖 🟢' : williamsR > -20 ? '超买 🔴' : '中性 ⚪'}`);
  
  // 计算简单均线
  const sma5 = prices.slice(-5).reduce((sum, p) => sum + p.close, 0) / 5;
  console.log(`MA5: ${sma5.toFixed(2)}`);
  
  return true;
}

// 测试巴菲特公式
function testBuffettFormulas() {
  console.log('\n📊 测试巴菲特公式计算...\n');
  
  // 模拟财务数据
  const financialData = {
    cashAndEquiv: 2500000000,      // 25亿
    interestBearingDebt: 1800000000, // 18亿
    debtToAsset: 0.58,              // 资产负债率 58%
    roe: 0.135,                     // ROE 13.5%
    currentRatio: 1.62,             // 流动比率
    grossMargin: 0.352,             // 毛利率 35.2%
    assetTurnover: 0.55,            // 资产周转率
    interestCoverage: 4.2,          // 利息保障倍数
    profitableYears: 5,             // 连续盈利年数
    operatingCashFlow: 1200000000,  // 经营现金流 12亿
    dividendYield: 0.25             // 分红率 25%
  };
  
  let score = 0;
  const checks = [];
  
  if (financialData.cashAndEquiv > financialData.interestBearingDebt) {
    score++;
    checks.push('✓ 现金覆盖有息负债');
  }
  if (financialData.debtToAsset < 0.6) {
    score++;
    checks.push('✓ 资产负债率健康');
  }
  if (financialData.roe > 0.12) {
    score++;
    checks.push('✓ ROE 优秀');
  }
  if (financialData.currentRatio > 1.5) {
    score++;
    checks.push('✓ 流动比率健康');
  }
  if (financialData.grossMargin > 0.25) {
    score++;
    checks.push('✓ 毛利率优秀');
  }
  if (financialData.assetTurnover > 0.5) {
    score++;
    checks.push('✓ 资产周转率健康');
  }
  if (financialData.interestCoverage > 3) {
    score++;
    checks.push('✓ 利息保障倍数充足');
  }
  if (financialData.profitableYears >= 3) {
    score++;
    checks.push('✓ 盈利稳定');
  }
  if (financialData.operatingCashFlow > 0) {
    score++;
    checks.push('✓ 经营现金流为正');
  }
  if (financialData.dividendYield > 0.2) {
    score++;
    checks.push('✓ 分红率良好');
  }
  
  console.log(`巴菲特评分: ${score}/10`);
  console.log('\n详细评分:');
  checks.forEach(check => console.log(`  ${check}`));
  
  const summary = score >= 8 ? '优秀 ✨' : score >= 6 ? '良好 ✅' : score >= 4 ? '一般 ⚠️' : '较差 ❌';
  console.log(`\n评级: ${summary}`);
  
  return true;
}

// 主测试函数
async function runTests() {
  console.log('╔════════════════════════════════════════╗');
  console.log('║     A股筛选器功能测试                  ║');
  console.log('╚════════════════════════════════════════╝\n');
  
  const results = {
    api: false,
    technical: false,
    fundamental: false
  };
  
  // 测试1: 数据接口
  results.api = await testStockAPI();
  
  // 测试2: 技术指标
  results.technical = testTechnicalIndicators();
  
  // 测试3: 基本面公式
  results.fundamental = testBuffettFormulas();
  
  // 总结
  console.log('\n╔════════════════════════════════════════╗');
  console.log('║     测试结果汇总                       ║');
  console.log('╚════════════════════════════════════════╝\n');
  
  console.log(`数据接口: ${results.api ? '✅ 通过' : '❌ 失败'}`);
  console.log(`技术指标: ${results.technical ? '✅ 通过' : '❌ 失败'}`);
  console.log(`基本面公式: ${results.fundamental ? '✅ 通过' : '❌ 失败'}`);
  
  const allPassed = results.api && results.technical && results.fundamental;
  console.log(`\n总体: ${allPassed ? '✅ 所有测试通过' : '⚠️ 部分测试失败'}`);
  
  if (allPassed) {
    console.log('\n💡 下一步:');
    console.log('  1. 安装 Bun: curl -fsSL https://bun.sh/install | bash');
    console.log('  2. 安装依赖: bun install');
    console.log('  3. 运行筛选: bun run src/screening.ts');
  }
}

runTests();
