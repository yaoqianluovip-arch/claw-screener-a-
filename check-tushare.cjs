#!/usr/bin/env node
/**
 * 测试 Tushare 积分和权限
 */

const https = require('https');

const TUSHARE_TOKEN = process.env.TUSHARE_TOKEN || '6fe6e08b01ca594a8c0c4b9a4b4400c374767170bda35bfc9bf0298d';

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
          resolve(jsonData);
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

async function checkUserInfo() {
  console.log('🔍 检查 Tushare 用户信息...\n');
  
  try {
    // 尝试获取用户积分信息
    const result = await callTushareAPI('user_info', {});
    console.log('用户信息:', JSON.stringify(result, null, 2));
  } catch (error) {
    console.log('无法获取用户信息:', error.message);
  }
}

async function testLowLevelAPIs() {
  console.log('\n📊 测试低权限接口...\n');
  
  // 测试股票列表（需要120积分）
  console.log('1. 测试股票列表接口...');
  try {
    const result = await callTushareAPI('stock_basic', { limit: 5 });
    if (result.code === 0) {
      console.log('✅ 股票列表接口正常');
      console.log(`   获取到 ${result.data.items.length} 条数据`);
    } else {
      console.log(`❌ ${result.msg}`);
    }
  } catch (error) {
    console.log(`❌ 错误: ${error.message}`);
  }
  
  // 测试日线数据（需要200积分）
  console.log('\n2. 测试日线数据接口...');
  try {
    const result = await callTushareAPI('daily', { 
      ts_code: '000001.SZ',
      limit: 5 
    });
    if (result.code === 0) {
      console.log('✅ 日线数据接口正常');
      console.log(`   获取到 ${result.data.items.length} 条数据`);
    } else {
      console.log(`❌ ${result.msg}`);
    }
  } catch (error) {
    console.log(`❌ 错误: ${error.message}`);
  }
  
  // 测试每日指标（需要400积分）
  console.log('\n3. 测试每日指标接口...');
  try {
    const result = await callTushareAPI('daily_basic', { 
      ts_code: '000001.SZ',
      limit: 1 
    });
    if (result.code === 0) {
      console.log('✅ 每日指标接口正常');
    } else {
      console.log(`❌ ${result.msg}`);
    }
  } catch (error) {
    console.log(`❌ 错误: ${error.message}`);
  }
}

async function main() {
  console.log('╔════════════════════════════════════════╗');
  console.log('║     Tushare 权限检查工具               ║');
  console.log('╚════════════════════════════════════════╝\n');
  
  await checkUserInfo();
  await testLowLevelAPIs();
  
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('💡 提示:');
  console.log('  - 股票列表接口需要 120 积分');
  console.log('  - 日线数据接口需要 200 积分');
  console.log('  - 每日指标接口需要 400 积分');
  console.log('  - 财务数据接口需要更高积分');
  console.log('\n  获取积分方式:');
  console.log('  1. 完善个人资料 (+100积分)');
  console.log('  2. 邀请好友注册 (+50积分/人)');
  console.log('  3. 捐赠支持 (+1000~5000积分)');
  console.log('  4. 加入社区贡献 (+200积分)');
}

main();
