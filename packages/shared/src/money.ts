/**
 * Parse what a person typed ("1200", "1,200.50", "₹ 80") into paise.
 * Returns null when it is not a valid positive amount.
 */
export function parseRupeesToPaise(input: string): number | null {
  const cleaned = input.replace(/[₹,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [rupees = "0", fraction = ""] = cleaned.split(".");
  const paise = Number(rupees) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(paise) || paise <= 0) return null;
  return paise;
}

/**
 * Tidies an amount field as it is typed, so it can only ever hold a valid
 * rupee amount: digits, at most one decimal point, and at most two digits after
 * it. "12.345" becomes "12.34", "1,200" becomes "1200", "12..5" becomes "12.5".
 */
export function sanitizeAmountInput(text: string): string {
  // Some keyboards put a comma where the decimal point belongs.
  const normalised = text.replace(/,(?=\d{0,2}$)/, ".").replace(/[^\d.]/g, "");
  const [whole = "", ...rest] = normalised.split(".");
  // Up to ten crore rupees is plenty for a trip, and keeps amounts in range.
  const rupees = whole.replace(/^0+(?=\d)/, "").slice(0, 9);
  if (rest.length === 0) return rupees;
  return `${rupees === "" ? "0" : rupees}.${rest.join("").slice(0, 2)}`;
}

/** 123450 -> "1234.50", 120000 -> "1200" — for pre-filling an amount field. */
export function paiseToRupeesInput(paise: number): string {
  const rupees = Math.trunc(paise / 100);
  const fraction = Math.abs(paise % 100);
  if (fraction === 0) return String(rupees);
  return `${rupees}.${String(fraction).padStart(2, "0")}`;
}

/** 123450 -> "₹1,234.50" (Indian digit grouping, no decimals when whole). */
export function formatINR(paise: number): string {
  const sign = paise < 0 ? "-" : "";
  const abs = Math.abs(paise);
  const rupees = Math.trunc(abs / 100);
  const fraction = abs % 100;
  const grouped = groupIndian(String(rupees));
  const decimals = fraction === 0 ? "" : `.${String(fraction).padStart(2, "0")}`;
  return `${sign}₹${grouped}${decimals}`;
}

// 1234567 -> 12,34,567 (last three digits, then pairs)
function groupIndian(digits: string): string {
  if (digits.length <= 3) return digits;
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3);
  return `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${last3}`;
}
