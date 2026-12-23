// Integer paise financial helpers with deterministic Indian numbering (₹1,25,000)

export const MAX_AMOUNT_PAISE = 99_999_999_999; // ₹99,99,99,999.99

/**
 * Parses a user-entered rupee string (e.g. "1,250.50", "450", "₹99.9") into integer paise.
 * Uses pure string splitting so floating-point precision drift never occurs.
 * Returns null if invalid, zero, negative, or exceeding MAX_AMOUNT_PAISE.
 */
export function parseRupeesToPaise(raw: string): number | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/[₹,\s]/g, "").trim();
  if (!cleaned) return null;

  if (!/^\d+(?:\.\d{0,2})?$/.test(cleaned)) {
    return null;
  }

  const [wholePart, decimalPart = ""] = cleaned.split(".");
  const rupees = Number(wholePart);
  if (!Number.isSafeInteger(rupees)) return null;

  const paiseFraction = Number(decimalPart.padEnd(2, "0"));
  const totalPaise = rupees * 100 + paiseFraction;

  if (
    !Number.isSafeInteger(totalPaise) ||
    totalPaise <= 0 ||
    totalPaise > MAX_AMOUNT_PAISE
  ) {
    return null;
  }

  return totalPaise;
}

/**
 * Formats an integer digit string using the Indian numbering system:
 * last 3 digits grouped together, then every 2 digits to the left.
 * Example: "125000" -> "1,25,000", "10000000" -> "1,00,00,000".
 */
export function formatIndianDigits(digits: string): string {
  const clean = digits.replace(/^0+(?=\d)/, "");
  if (clean.length <= 3) return clean;
  const lastThree = clean.slice(-3);
  const rest = clean.slice(0, -3);
  const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `${groupedRest},${lastThree}`;
}

export interface FormatINROptions {
  showDecimals?: "auto" | "always" | "never";
  signed?: boolean;
  compact?: boolean;
}

/**
 * Formats integer paise into Indian Rupee display string.
 * Examples:
 * - 12500000 -> "₹1,25,000"
 * - 125050 -> "₹1,250.50"
 * - -45000 -> "-₹450"
 * - 500000 (signed: true) -> "+₹5,000"
 */
export function formatINR(
  paise: number,
  options: FormatINROptions = {}
): string {
  const { showDecimals = "auto", signed = false, compact = false } = options;

  const safePaise = Number.isFinite(paise) ? Math.round(paise) : 0;
  const isNegative = safePaise < 0;
  const absPaise = Math.abs(safePaise);

  const sign = isNegative ? "-" : signed && absPaise > 0 ? "+" : "";

  if (compact) {
    const rupees = absPaise / 100;
    if (rupees >= 10_000_000) {
      const cr = rupees / 10_000_000;
      const text = cr >= 10 ? cr.toFixed(0) : Number(cr.toFixed(1)).toString();
      return `${sign}₹${text}Cr`;
    }
    if (rupees >= 100_000) {
      const lakh = rupees / 100_000;
      const text =
        lakh >= 10 ? lakh.toFixed(0) : Number(lakh.toFixed(1)).toString();
      return `${sign}₹${text}L`;
    }
    if (rupees >= 1_000) {
      const k = rupees / 1_000;
      const text = k >= 10 ? k.toFixed(0) : Number(k.toFixed(1)).toString();
      return `${sign}₹${text}K`;
    }
    return `${sign}₹${Math.round(rupees)}`;
  }

  const wholeRupees = Math.floor(absPaise / 100);
  const remainderPaise = absPaise % 100;
  const formattedWhole = formatIndianDigits(String(wholeRupees));

  if (showDecimals === "never") {
    const roundedWhole = Math.round(absPaise / 100);
    return `${sign}₹${formatIndianDigits(String(roundedWhole))}`;
  }

  if (showDecimals === "always" || (showDecimals === "auto" && remainderPaise > 0)) {
    const decimals = String(remainderPaise).padStart(2, "0");
    return `${sign}₹${formattedWhole}.${decimals}`;
  }

  return `${sign}₹${formattedWhole}`;
}

/**
 * Converts integer paise back into a clean decimal input value for edit forms.
 */
export function paiseToInputString(paise: number): string {
  const safe = Math.max(0, Math.round(paise));
  const whole = Math.floor(safe / 100);
  const rem = safe % 100;
  if (rem === 0) return String(whole);
  return `${whole}.${String(rem).padStart(2, "0")}`;
}

/**
 * Formats integer paise to plain decimal rupee string suitable for CSV export (no currency symbol).
 */
export function paiseToPlainRupees(paise: number): string {
  const safe = Math.round(paise);
  const sign = safe < 0 ? "-" : "";
  const abs = Math.abs(safe);
  const whole = Math.floor(abs / 100);
  const rem = abs % 100;
  return `${sign}${whole}.${String(rem).padStart(2, "0")}`;
}
