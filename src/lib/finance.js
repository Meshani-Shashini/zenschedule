export const baseAmt = (item, baseCurrency) =>
  item.amt * (item.cur === baseCurrency ? 1 : item.rate || 1);

export const baseAmount = baseAmt;
