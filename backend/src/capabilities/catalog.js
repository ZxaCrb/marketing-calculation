export const PRODUCT_DATA_QUERY_FIELDS = [
  '\u9500\u552e\u5927\u533a',
  '\u4e1a\u52a1\u90e8',
  '6\u4f4d\u7801',
  '\u4ea7\u54c1\u540d\u79f0',
  '\u4ea7\u54c1\u7b80\u79f0',
  '\u5f00\u7968\u4ef7',
  '\u76f4\u6298',
  '\u4e8b\u540e\u6298',
  '\u56fa\u5b9a\u8d39\u7528',
  '\u5956\u76d6\u8d39',
  '\u626b\u7801\u8d39',
  '\u5305\u88c5\u7269\u6536\u652f',
  '\u8d60\u9152\u4ef7\u683c',
  '\u8f6c\u6362',
  '\u53ef\u6700\u5927\u6295\u5165\u8d39\u7528',
  '\u6700\u5927\u53ef\u6295\u5165',
  '\u6700\u5927\u53ef\u6295\u5165\u7a7a\u95f4',
  '\u53ef\u6295\u5165\u7a7a\u95f4',
  '\u6295\u5165\u4e0a\u9650',
  '\u7ea2\u5305',
  '\u6bdb\u5229'
];

export const capabilityCatalog = [
  {
    code: 'general_chat',
    name: 'General chat',
    functionName: 'General chat',
    description: 'Handle small talk, capability introductions, or questions unrelated to Snow Beer / CR Beer business.',
    whenToUse: [
      'The user is making small talk, such as greetings.',
      'The user asks what the assistant can do.',
      'The user asks about topics unrelated to Snow Beer / CR Beer business.'
    ],
    whenNotToUse: [
      'The user asks about Snow Beer / CR Beer business, policies, channels, sales, activities, costs, or product data.',
      'The user describes a marketing policy calculation.'
    ],
    examples: [
      '\u4f60\u597d',
      '\u4f60\u80fd\u5e2e\u6211\u505a\u4ec0\u4e48',
      '\u4ecb\u7ecd\u4e00\u4e0b\u5149\u523b\u673a'
    ],
    routingKeywords: [],
    formShape: {},
    requiredRules: [],
    artifactTypes: []
  },
  {
    code: 'product_query',
    name: 'Product data query',
    functionName: '\u4ea7\u54c1\u6570\u636e\u67e5\u8be2',
    description: 'Query product data from the local product database with the current user permission.',
    whenToUse: [
      'The user asks for product information stored in the product database.',
      'The user provides a product name or short name and asks for local product data fields.',
      `The user asks for one of these product data fields: ${PRODUCT_DATA_QUERY_FIELDS.join(', ')}, Z, S, or W.`,
      'The user asks for invoice price, product code, product name, product short name, regional sales data, discounts, fees, conversion, max investment, red packet, or gross margin.',
      'The user only wants product data and is not asking to calculate or explain a policy.'
    ],
    whenNotToUse: [
      'The user asks about Snow Beer policy rules or business process knowledge.',
      'The user has provided a marketing policy and asks for a calculation.',
      'The user is only chatting.'
    ],
    examples: [
      '\u67e5\u4e00\u4e0b\u52c7\u95ef500ml\u7684\u5f00\u7968\u4ef7',
      '\u67e5\u4e00\u4e0b\u52c7\u95ef500ml\u7684\u9500\u552e\u5927\u533a\u548c\u4e1a\u52a1\u90e8',
      '\u7eaf\u751f\u7684\u6bdb\u5229\u3001\u76f4\u6298\u3001\u626b\u7801\u8d39\u662f\u591a\u5c11',
      '\u52c7\u95ef500ml\u7684 Z/S/W \u662f\u591a\u5c11',
      '\u67e5\u8be2\u7eaf\u751f\u7684\u4ea7\u54c1\u4fe1\u606f'
    ],
    routingKeywords: [
      '\u4ef7\u683c',
      '\u6210\u672c',
      '\u4ea7\u54c1\u4fe1\u606f',
      '\u4ea7\u54c1\u8d44\u6599',
      '\u4ea7\u54c1\u7f16\u7801',
      '\u4ea7\u54c1\u540d',
      'Z/S/W',
      'Z\u3001S\u3001W',
      ...PRODUCT_DATA_QUERY_FIELDS
    ],
    formShape: {
      query: ''
    },
    requiredRules: ['User message should contain the product keyword to query.'],
    artifactTypes: ['product_data_result']
  },
  {
    code: 'marketing_calculation',
    name: 'Marketing calculation',
    functionName: '\u8425\u9500\u6d4b\u7b97',
    description: 'Parse marketing policy text into an editable calculation draft.',
    whenToUse: [
      'The user describes products, quantities, gifts, volume-based incentives, fixed investment, ROI, or policy cost calculation.',
      'The user wants to evaluate whether a marketing policy is worthwhile.',
      'The user wants to turn policy text into an editable calculation table.'
    ],
    whenNotToUse: [
      'The user only asks for product data from the database.',
      'The user asks a policy knowledge question without asking for a calculation.',
      'The user is only chatting.'
    ],
    examples: [
      '\u52c7\u95ef500ml 10\u4ef6\uff0c\u642d\u8d60\u7eaf\u751f3\u4ef6',
      '\u8fd9\u4e2a\u65b9\u6848 ROI \u600e\u4e48\u7b97',
      '\u56fa\u6295 3000 \u5143\uff0c\u6d4b\u4e00\u4e0b\u8d39\u7528'
    ],
    routingKeywords: [
      '\u6d4b\u7b97',
      '\u642d\u8d60',
      '\u968f\u91cf',
      '\u56fa\u6295',
      '\u56fa\u5b9a\u6295\u5165',
      'roi',
      '\u9500\u91cf',
      '\u4ef6',
      '\u7bb1',
      '\u74f6',
      'ml',
      'kl'
    ],
    formShape: {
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
    requiredRules: [
      'Each product row should include product_name_raw, quantity, unit, and behavior_code.',
      'product_name_confirmed can be filled after product lookup and is not required at this stage.',
      'Fixed investment rows should include amount when present.'
    ],
    artifactTypes: ['marketing_calculation_table']
  },
  {
    code: 'policy_qa',
    name: 'Policy Q&A',
    functionName: '\u653f\u7b56\u95ee\u7b54',
    description: 'Answer Snow Beer / CR Beer business and policy questions through the configured policy knowledge API.',
    whenToUse: [
      'The user asks a Snow Beer / CR Beer business-related question that is not pure small talk and not unrelated general knowledge.',
      'The user asks about Snow Beer policies, sales rules, channel rules, activities, fees, budgets, claims, approvals, or business process knowledge.',
      'The user mentions Snow Beer, CR Beer, beer business, sales policy, channel, distributor, terminal, activity, or regional business context.'
    ],
    whenNotToUse: [
      'The user only greets the assistant or asks what the assistant can do.',
      'The user asks an unrelated general question such as lithography machines.',
      'The user only asks for product data stored in the local database.',
      'The user asks to calculate or structure a concrete marketing policy.'
    ],
    examples: [
      '\u96ea\u82b1\u5564\u9152\u7684\u6e20\u9053\u653f\u7b56\u600e\u4e48\u7406\u89e3',
      '\u7ec8\u7aef\u6d3b\u52a8\u8d39\u7528\u6838\u9500\u6709\u4ec0\u4e48\u8981\u6c42',
      '\u534e\u6da6\u96ea\u82b1\u7ecf\u9500\u5546\u653f\u7b56\u600e\u4e48\u95ee'
    ],
    routingKeywords: [
      '\u96ea\u82b1',
      '\u534e\u6da6',
      '\u5564\u9152',
      '\u653f\u7b56',
      '\u6e20\u9053',
      '\u7ecf\u9500\u5546',
      '\u7ec8\u7aef',
      '\u4e1a\u52a1',
      '\u9500\u552e',
      '\u8d39\u7528',
      '\u6d3b\u52a8',
      '\u4fc3\u9500',
      '\u6838\u9500',
      '\u9884\u7b97',
      '\u5927\u533a'
    ],
    formShape: {
      question: ''
    },
    requiredRules: ['The question should be related to Snow Beer / CR Beer business or policy knowledge.'],
    artifactTypes: ['policy_qa_result', 'fastgpt_interactive']
  }
];

export function getCapabilityDefinition(code) {
  return capabilityCatalog.find((capability) => capability.code === code) || null;
}
