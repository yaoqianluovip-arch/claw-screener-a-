#!/usr/bin/env python3
"""
AKShare 代理测试脚本
"""

import os
# 设置代理
os.environ['HTTP_PROXY'] = 'http://10.11.44.56:7890'
os.environ['HTTPS_PROXY'] = 'http://10.11.44.56:7890'

import akshare as ak

def test_with_proxy():
    print("🧪 测试通过代理获取数据...")
    print(f"代理: {os.environ.get('HTTP_PROXY')}\n")
    
    try:
        # 测试获取股票列表
        print("📊 获取股票列表...")
        df = ak.stock_zh_a_spot_em()
        print(f"✅ 成功！获取到 {len(df)} 只股票")
        print("\n前5只:")
        for idx, row in df.head(5).iterrows():
            print(f"  {idx+1}. {row['名称']} ({row['代码']}) - ¥{row['最新价']}")
        return True
    except Exception as e:
        print(f"❌ 失败: {e}")
        return False

if __name__ == "__main__":
    test_with_proxy()
