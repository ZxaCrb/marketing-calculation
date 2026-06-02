import pandas as pd
import numpy as np

input_file = "陕西秦小皇测算数据汇总.csv"
output_file = "陕西秦小皇测算数据汇总_clean.csv"

# 全部以文本读入，避免格式丢失
try:
    df = pd.read_csv(input_file, encoding='gbk', dtype=str)
except:
    df = pd.read_csv(input_file, encoding='utf-8', dtype=str)

# 1. 去除列名前后空格
df.columns = df.columns.str.strip()

# 2. 需要清理的列
clean_cols = ['奖盖费', '扫码费', '包装物收支']

# 3. 脏值列表（可根据实际情况增减）
dirty = [' - ', '-', '#REF!', '#DIV/0!', '#N/A', '#VALUE!', '#NAME?', '#NULL!', '#NUM!', ' ', '']

# 4. 分列处理
for col in clean_cols:
    if col not in df.columns:
        print(f"警告：列 '{col}' 不存在，跳过")
        continue

    # 先替换脏值为 NaN
    df[col] = df[col].replace(dirty, np.nan)

    # 如果是数值列，再强制转换为数字（无法转换的置为 NaN）
    if col in ['奖盖费', '扫码费']:
        df[col] = pd.to_numeric(df[col], errors='coerce')
    # 包装物收支保持文本类型，不做数值转换

# 5. 保存为 UTF-8
df.to_csv(output_file, index=False, encoding='utf-8-sig')
print(f"清理完成！已生成 {output_file}")