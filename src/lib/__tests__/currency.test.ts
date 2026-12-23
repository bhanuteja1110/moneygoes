import { describe, expect, it } from "vitest";
import {
  formatINR,
  formatIndianDigits,
  paiseToInputString,
  paiseToPlainRupees,
  parseRupeesToPaise,
} from "@/lib/currency";

describe("currency integer-paise math & Indian formatting", () => {
  it("parses rupees to exact integer paise without floating-point drift", () => {
    expect(parseRupeesToPaise("19.99")).toBe(1999);
    expect(parseRupeesToPaise("0.10")).toBe(10);
    expect(parseRupeesToPaise("0.2")).toBe(20);
    expect(parseRupeesToPaise("1,25,000")).toBe(12500000);
    expect(parseRupeesToPaise("₹450.50")).toBe(45050);
    expect(parseRupeesToPaise("1000")).toBe(100000);
    // Rejects invalid / zero / negative / >2 decimals
    expect(parseRupeesToPaise("")).toBeNull();
    expect(parseRupeesToPaise("0")).toBeNull();
    expect(parseRupeesToPaise("0.00")).toBeNull();
    expect(parseRupeesToPaise("-50")).toBeNull();
    expect(parseRupeesToPaise("12.345")).toBeNull();
    expect(parseRupeesToPaise("abc")).toBeNull();
  });

  it("groups digits using Indian numbering system", () => {
    expect(formatIndianDigits("0")).toBe("0");
    expect(formatIndianDigits("999")).toBe("999");
    expect(formatIndianDigits("1000")).toBe("1,000");
    expect(formatIndianDigits("12500")).toBe("12,500");
    expect(formatIndianDigits("125000")).toBe("1,25,000");
    expect(formatIndianDigits("10000000")).toBe("1,00,00,000");
  });

  it("formats INR accurately across auto, always, never, signed, and compact modes", () => {
    expect(formatINR(12500000)).toBe("₹1,25,000");
    expect(formatINR(125050)).toBe("₹1,250.50");
    expect(formatINR(0)).toBe("₹0");
    expect(formatINR(-45000)).toBe("-₹450");
    expect(formatINR(500000, { signed: true })).toBe("+₹5,000");
    expect(formatINR(12500000, { showDecimals: "always" })).toBe(
      "₹1,25,000.00"
    );
    expect(formatINR(15000000, { compact: true })).toBe("₹1.5L");
    expect(formatINR(150000, { compact: true })).toBe("₹1.5K");
  });

  it("converts paise back into clean edit input and CSV strings", () => {
    expect(paiseToInputString(125000)).toBe("1250");
    expect(paiseToInputString(125050)).toBe("1250.50");
    expect(paiseToPlainRupees(125050)).toBe("1250.50");
    expect(paiseToPlainRupees(125000)).toBe("1250.00");
  });
});
