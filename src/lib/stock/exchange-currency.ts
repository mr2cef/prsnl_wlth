/**
 * Maps Yahoo Finance exchange codes to ISO 4217 currency codes.
 * Returns null for unknown exchanges — currency field should not be updated when null.
 */
const EXCHANGE_CURRENCY_MAP: Record<string, string> = {
  // US exchanges
  NMS: "USD", // NASDAQ
  NYQ: "USD", // NYSE
  NGM: "USD", // NASDAQ Global Market
  PCX: "USD", // NYSE Arca
  CBT: "USD", // CBOT
  NYB: "USD", // NYSE AMEX Bonds
  // European exchanges
  GER: "EUR", // XETRA
  FRA: "EUR", // Frankfurt
  PAR: "EUR", // Euronext Paris
  AMS: "EUR", // Euronext Amsterdam
  MIL: "EUR", // Borsa Italiana
  EBS: "CHF", // SIX Swiss Exchange
  // UK exchanges
  LSE: "GBP", // London Stock Exchange
  IOB: "USD", // London IOB / GDRs
  // Canadian exchanges
  TOR: "CAD", // Toronto Stock Exchange
  VAN: "CAD", // TSX Venture
  // Asia-Pacific exchanges
  ASX: "AUD", // Australian Securities Exchange
  HKG: "HKD", // Hong Kong Stock Exchange
  TKS: "JPY", // Tokyo Stock Exchange
  OSA: "JPY", // Osaka Exchange
};

/**
 * Returns the ISO 4217 currency code for a given Yahoo Finance exchange code.
 * Returns null for unknown or missing exchanges — callers must treat null as "don't auto-fill".
 */
export function exchangeToCurrency(exchange: string | undefined): string | null {
  if (!exchange) return null;
  return EXCHANGE_CURRENCY_MAP[exchange.toUpperCase()] ?? null;
}
