export const example = '红爵330*24瓶 10件，同时搭赠 超勇280*24瓶 3件，同时固投 100元，同时搭赠 清爽330*12听 5件';

export const quantitySuggestions = ['5件', '10件', '15件'].map((value) => ({ type: 'quantity', value, label: value }));
export const actionSuggestions = ['搭赠', '固投', '随量'].map((value) => ({ type: 'action', value, label: value }));
export const actionKeywords = new Set(['搭赠', '固投', '固定投入', '随量']);

export function getProductSuggestionRange(text, caretIndex) {
  const beforeCaret = text.slice(0, caretIndex);
  const match = beforeCaret.match(/([^\s，。；;、：:（）()]{2,})$/u);
  if (!match) return null;
  const query = match[1].trim();
  if (query.length < 2) return null;
  if (actionKeywords.has(query)) return null;
  return {
    query,
    start: caretIndex - match[1].length,
    end: caretIndex
  };
}

export function getQuantityCompletionContext(text, caretIndex) {
  const beforeCaret = text.slice(0, caretIndex);
  const match = beforeCaret.match(/(\d+(?:\.\d+)?)\s*(件|箱|瓶|听|盒|包)\s*$/u);
  if (!match) return null;

  const quantityStart = beforeCaret.length - match[0].length;
  const delimiterIndexes = ['，', ',', '。', '；', ';', '、', '\n'].map((delimiter) =>
    beforeCaret.lastIndexOf(delimiter, quantityStart)
  );
  const lastDelimiterIndex = Math.max(-1, ...delimiterIndexes);
  const currentSegment = beforeCaret.slice(lastDelimiterIndex + 1, quantityStart);
  const isAfterActionKeyword = [...actionKeywords].some((keyword) => currentSegment.includes(keyword));

  return {
    quantity: match[1],
    unit: match[2],
    isAfterActionKeyword
  };
}
