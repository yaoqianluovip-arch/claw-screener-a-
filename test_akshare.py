#!/usr/bin/env python3
"""
AKShare 测试脚本
验证 A 股数据获取功能
"""

import akshare as ak
import json

def test_stock_list():
    """测试获取股票列表"""
    print("📊 测试获取股票列表...")
    try:
        # 获取 A 股列表
        stock_df = ak.stock_zh_a_spot_em()
        print(f"✅ 成功获取 {len(stock_df)} 只股票")
        print("\n前5只股票:")
        for idx, row in stock_df.head(5).iterrows():
            print(f"  {idx+1}. {row['名称']} ({row['代码']}) - ¥{row['最新价']}")
        return True
    except Exception as e:
        print(f"❌ 失败: {e}")
        return False

def test_daily_data():
    """测试获取日线数据"""
    print("\n📈 测试获取日线数据（平安银行）...")
    try:
        # 获取平安银行历史数据
        df = ak.stock_zh_a_hist(symbol="000001", period="daily", start_date="20250101", adjust="qfq")
        print(f"✅ 成功获取 {len(df)} 天数据")
        print("\n最近5个交易日:")
        for idx, row in df.tail(5).iterrows():
            print(f"  {row['日期']}: 开{row['开盘']:.2f} 收{row['收盘']:.2f} 涨{row['涨跌幅']:.2f}%")
        return True
    except Exception as e:
        print(f"❌ 失败: {e}")
        return False

def test_realtime_quote():
    """测试获取实时行情"""
    print("\n💰 测试获取实时行情（贵州茅台）...")
    try:
        # 获取实时行情
        df = ak.stock_zh_a_spot_em()
        stock = df[df['代码'] == '600519']
        if not stock.empty:
            row = stock.iloc[0]
            print(f"✅ 成功获取行情")
            print(f"  {row['名称']} ({row['代码']})")
            print(f"  最新价: ¥{row['最新价']}")
            print(f"  涨跌幅: {row['涨跌幅']}%")
            print(f"  换手率: {row['换手率']}%")
            print(f"  市盈率: {row['市盈率-动态']}")
        return True
    except Exception as e:
        print(f"❌ 失败: {e}")
        return False

def test_limit_up():
    """测试获取涨停股"""
    print("\n🔥 测试获取涨停股...")
    try:
        # 获取今日涨停股
        df = ak.stock_zt_pool_em(date="20250227")
        print(f"✅ 成功获取 {len(df)} 只涨停股")
        print("\n前5只涨停股:")
        for idx, row in df.head(5).iterrows():
            print(f"  {idx+1}. {row['名称']} ({row['代码']}) - 涨停时间: {row['首次封板时间']}")
        return True
    except Exception as e:
        print(f"❌ 失败: {e}")
        return False

def main():
    print("╔════════════════════════════════════════╗")
    print("║     AKShare 数据接口测试               ║")
    print("╚════════════════════════════════════════╝\n")
    
    results = {
        "股票列表": test_stock_list(),
        "日线数据": test_daily_data(),
        "实时行情": test_realtime_quote(),
        "涨停数据": test_limit_up()
    }
    
    print("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
    print("📊 测试结果汇总")
    print("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n")
    
    for name, result in results.items():
        status = "✅ 通过" if result else "❌ 失败"
        print(f"{name}: {status}")
    
    all_passed = all(results.values())
    print(f"\n总体: {'✅ 所有测试通过' if all_passed else '⚠️ 部分测试失败'}")
    
    if all_passed:
        print("\n💡 AKShare 配置成功！可以开始使用 A 股数据了。")

if __name__ == "__main__":
    main()
