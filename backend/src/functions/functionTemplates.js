export const functionTemplates = {
  marketing_calculation: {
    function_code: 'marketing_calculation',
    function_name: '营销测算',
    description: '引导用户补全营销测算所需产品、销量、关键词和行为。',
    form_shape: {
      items: [
        {
          product_name_raw: '',
          product_name_confirmed: '',
          quantity: null,
          unit: '',
          keyword_raw: '',
          behavior_code: '',
          behavior_description: '',
          status: 'draft'
        }
      ],
      fixed_costs: [
        {
          amount: null,
          keyword_raw: '',
          behavior_code: 'fixed_cost',
          status: 'draft'
        }
      ]
    },
    required_rules: [
      '每个产品行必须有 product_name_raw、quantity、unit、behavior_code。',
      '产品标准名 product_name_confirmed 可以后续产品库确认，本阶段不强制。',
      '固定投入如果出现，必须有 amount。'
    ]
  },
  product_query: {
    function_code: 'product_query',
    function_name: '产品查询',
    description: '引导用户补全产品查询条件。',
    form_shape: {
      product_name_raw: '',
      department_code: '',
      effective_date: '',
      query_fields: []
    },
    required_rules: ['必须有 product_name_raw。部门默认使用当前权限部门。']
  }
};

export function getFunctionTemplate(functionCode = 'marketing_calculation') {
  return functionTemplates[functionCode] || functionTemplates.marketing_calculation;
}

export function listFunctionTemplates() {
  return Object.values(functionTemplates).map(({ function_code, function_name, description }) => ({
    function_code,
    function_name,
    description
  }));
}
