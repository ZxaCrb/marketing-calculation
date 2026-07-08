import { searchCalculationProducts } from '../../db/productRepository.js';

const PRODUCT_FIELD_DEFINITIONS = [
  { canonical: '\u9500\u552e\u5927\u533a', aliases: ['\u9500\u552e\u5927\u533a'] },
  { canonical: '\u4e1a\u52a1\u90e8', aliases: ['\u4e1a\u52a1\u90e8'] },
  { canonical: '6\u4f4d\u7801', aliases: ['6\u4f4d\u7801', '\u4ea7\u54c1\u7f16\u7801'] },
  { canonical: '\u4ea7\u54c1\u540d\u79f0', aliases: ['\u4ea7\u54c1\u540d\u79f0', '\u4ea7\u54c1\u540d', 'product_name'] },
  { canonical: '\u4ea7\u54c1\u7b80\u79f0', aliases: ['\u4ea7\u54c1\u7b80\u79f0', '\u7b80\u79f0', 'short_name'] },
  { canonical: '\u5f00\u7968\u4ef7', aliases: ['\u5f00\u7968\u4ef7', '\u4ef7\u683c', 'invoice_price'] },
  { canonical: '\u76f4\u6298', aliases: ['\u76f4\u6298'] },
  { canonical: '\u4e8b\u540e\u6298', aliases: ['\u4e8b\u540e\u6298'] },
  { canonical: '\u56fa\u5b9a\u8d39\u7528', aliases: ['\u56fa\u5b9a\u8d39\u7528'] },
  { canonical: 'Z', aliases: ['Z'] },
  { canonical: 'S', aliases: ['S'] },
  { canonical: 'W', aliases: ['W'] },
  { canonical: '\u5956\u76d6\u8d39', aliases: ['\u5956\u76d6\u8d39'] },
  { canonical: '\u626b\u7801\u8d39', aliases: ['\u626b\u7801\u8d39'] },
  { canonical: '\u5305\u88c5\u7269\u6536\u652f', aliases: ['\u5305\u88c5\u7269\u6536\u652f'] },
  { canonical: '\u8d60\u9152\u4ef7\u683c', aliases: ['\u8d60\u9152\u4ef7\u683c'] },
  { canonical: '\u8f6c\u6362', aliases: ['\u8f6c\u6362'] },
  {
    canonical: '\u53ef\u6700\u5927\u6295\u5165\u8d39\u7528',
    aliases: [
      '\u53ef\u6700\u5927\u6295\u5165\u8d39\u7528',
      '\u6700\u5927\u53ef\u6295\u5165\u8d39\u7528',
      '\u6700\u5927\u53ef\u6295\u5165\u7a7a\u95f4',
      '\u6700\u5927\u53ef\u6295\u5165',
      '\u53ef\u6295\u5165\u7a7a\u95f4',
      '\u53ef\u6295\u5165',
      '\u6295\u5165\u4e0a\u9650',
      '\u6700\u5927\u6295\u5165',
      '\u6700\u5927\u53ef\u6295',
      '\u53ef\u6295'
    ]
  },
  { canonical: '\u7ea2\u5305', aliases: ['\u7ea2\u5305'] },
  { canonical: '\u6bdb\u5229', aliases: ['\u6bdb\u5229'] }
];

const PRODUCT_DATA_FIELD_TERMS = [
  ...new Set([
    ...PRODUCT_FIELD_DEFINITIONS.flatMap((field) => field.aliases),
    '\u4ea7\u54c1\u4fe1\u606f',
    '\u4ea7\u54c1\u8d44\u6599',
    '\u5b57\u6bb5',
    '\u6570\u503c',
    '\u6570\u636e',
    '\u591a\u5c11'
  ])
].sort((left, right) => right.length - left.length);

const DEFAULT_SUMMARY_FIELDS = [
  '\u4ea7\u54c1\u7b80\u79f0',
  '\u4ea7\u54c1\u540d\u79f0',
  '6\u4f4d\u7801',
  '\u9500\u552e\u5927\u533a',
  '\u4e1a\u52a1\u90e8',
  '\u5f00\u7968\u4ef7',
  '\u53ef\u6700\u5927\u6295\u5165\u8d39\u7528',
  '\u6bdb\u5229'
];

function fieldDefinition(canonical) {
  return PRODUCT_FIELD_DEFINITIONS.find((field) => field.canonical === canonical);
}

function hasValue(value) {
  return value !== null && value !== undefined && String(value).trim() !== '';
}

function readField(row, canonical) {
  const definition = fieldDefinition(canonical);
  const keys = definition?.aliases || [canonical];
  const key = keys.find((candidate) => hasValue(row[candidate]));
  if (!key) return null;
  return {
    label: canonical,
    value: row[key]
  };
}

function readRequestedField(row, canonical) {
  return readField(row, canonical) || { label: canonical, value: '\u672a\u7ef4\u62a4' };
}

function uniqueValues(values) {
  return [...new Set(values.filter(Boolean))];
}

function requestedFields(message) {
  const text = String(message || '').toLowerCase();
  const fields = PRODUCT_FIELD_DEFINITIONS.filter((field) =>
    field.aliases.some((alias) => {
      if (/^[zsw]$/i.test(alias)) {
        return new RegExp(`(?:^|[\\s/、,，])${alias}(?:$|[\\s/、,，])`, 'i').test(message);
      }
      return text.includes(String(alias).toLowerCase());
    })
  ).map((field) => field.canonical);

  return uniqueValues(fields);
}

function summaryFields(message) {
  const requested = requestedFields(message);
  if (!requested.length) return DEFAULT_SUMMARY_FIELDS;
  return requested;
}

function extractProductKeyword(message) {
  let keyword = String(message || '').replace(
    /\u67e5\u8be2|\u67e5\u4e00\u4e0b|\u67e5|\u770b\u4e00\u4e0b|\u5e2e\u6211\u770b|\u662f\u591a\u5c11|\u591a\u5c11|\u4ec0\u4e48|\u6210\u672c|\u4ef7\u683c/g,
    ' '
  );
  PRODUCT_DATA_FIELD_TERMS.forEach((term) => {
    keyword = keyword.replaceAll(term, ' ');
  });

  return keyword
    .replace(/\b[ZSW]\b/gi, ' ')
    .replace(/\u7684/g, ' ')
    .replace(/[、,，.。?？:：/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function summarizeRows(rows, message) {
  if (!rows.length) return '\u672a\u5728\u5f53\u524d\u6743\u9650\u8303\u56f4\u5185\u67e5\u5230\u5339\u914d\u4ea7\u54c1\u6570\u636e\u3002';
  const fields = summaryFields(message);
  const requested = requestedFields(message);

  return rows
    .slice(0, 5)
    .map((row, index) => {
      const preferredValues = requested.length
        ? fields.map((field) => readRequestedField(row, field))
        : fields.map((field) => readField(row, field)).filter(Boolean);
      const fallbackValues = requested.length
        ? []
        : Object.entries(row)
            .filter(([, value]) => hasValue(value))
            .filter(([key]) => !preferredValues.some((item) => item.label === key))
            .slice(0, Math.max(0, 8 - preferredValues.length))
            .map(([key, value]) => ({ label: key, value }));
      const values = [...preferredValues, ...fallbackValues]
        .map(({ label, value }) => `${label}: ${value}`)
        .join('\uff0c');
      return `${index + 1}. ${values}`;
    })
    .join('\n');
}

export const productQueryCapability = {
  code: 'product_query',
  async run({ session, message, searchProductsFn = searchCalculationProducts }) {
    const keyword = extractProductKeyword(message) || String(message || '').trim();
    const rows = keyword
      ? await searchProductsFn({
          keyword,
          activePermission: session.activePermission,
          limit: 8
        })
      : [];

    return {
      assistantReply: summarizeRows(rows, message),
      status: rows.length ? 'answered' : 'not_found',
      missingFields: keyword ? [] : ['\u4ea7\u54c1\u5173\u952e\u8bcd'],
      uncertainFields: [],
      parseError: false,
      artifacts: [
        {
          type: 'product_data_result',
          title: 'Product data query result',
          status: rows.length ? 'answered' : 'not_found',
          payload: {
            query: message,
            keyword,
            requestedFields: requestedFields(message)
          },
          result: {
            rows
          },
          metadata: {
            source: 'database',
            rowCount: rows.length
          }
        }
      ]
    };
  }
};
