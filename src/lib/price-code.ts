/**
 * The shop's secret price code: 10 letters standing for the digits 1 2 3 4 5 6 7 8 9 0,
 * so a purchase rate on a tag means nothing to a customer.
 */
export const CODE_DIGITS = "1234567890";

/** a code is 10 different letters, or empty (no code: plain digits) */
export function isValidPriceCode(code: string): boolean {
  if (code === "") return true;
  return /^[A-Z]{10}$/.test(code) && new Set(code).size === 10;
}

/** purchase rate per kg in lakhs with 2 decimals: 2,60,000 -> "2.60" */
export function rateInLakh(rateKg: number): string {
  return (rateKg / 100_000).toFixed(2);
}

/** swap each digit for its code letter; "." and anything else stay */
export function encodeDigits(text: string, code: string): string {
  if (!isValidPriceCode(code) || code === "") return text;
  return text.replace(/\d/g, (d) => code[CODE_DIGITS.indexOf(d)]);
}

/** what the tag prints after "MR" (the purchase rate) */
export function prOnTag(rateKg: number, code: string): string {
  return encodeDigits(rateInLakh(rateKg), code);
}
