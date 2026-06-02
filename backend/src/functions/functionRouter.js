export function inferFunctionCode(message = '') {
  const text = message.toLowerCase();
  if (/查|查询|价格|开票价|成本/.test(text)) return 'product_query';
  if (/测算|搭赠|随量|固投|固定投入|roi|销量|件|箱|瓶/.test(text)) return 'marketing_calculation';
  return 'marketing_calculation';
}
