# 营销测算模型

## 输入项

| 字段 | 说明 |
| --- | --- |
| budget | 投放预算 |
| cpc | 平均点击成本 |
| click_rate | 点击率 |
| lead_rate | 线索转化率 |
| deal_rate | 成交转化率 |
| average_order_value | 客单价 |
| gross_margin_rate | 毛利率 |

## 计算公式

| 指标 | 公式 |
| --- | --- |
| clicks | budget / cpc |
| leads | clicks * lead_rate |
| deals | leads * deal_rate |
| revenue | deals * average_order_value |
| gross_profit | revenue * gross_margin_rate |
| roi | revenue / budget |
| profit_roi | gross_profit / budget |

## 示例假设

| 字段 | 示例值 |
| --- | --- |
| budget | 10000 |
| cpc | 5 |
| lead_rate | 8% |
| deal_rate | 20% |
| average_order_value | 3000 |
| gross_margin_rate | 40% |
