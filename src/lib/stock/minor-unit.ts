/** Currencies Yahoo quotes in the minor unit, with their major currency (London in pence). */
const MINOR_UNITS: Record<string, string> = { GBp: "GBP", GBX: "GBP", ZAc: "ZAR", ILA: "ILS" };

/**
 * Price in the major unit: 8512 GBp → 85.12 GBP. Other currencies pass through.
 * Applied where Yahoo data enters the app, so the cache and FX lookups only see ISO codes.
 */
export function toMajorUnit(
  price: number | null,
  currency: string | null,
): { price: number | null; currency: string | null } {
  const major = currency ? MINOR_UNITS[currency] : undefined;
  if (!major) return { price, currency };
  return { price: price == null ? null : price / 100, currency: major };
}
