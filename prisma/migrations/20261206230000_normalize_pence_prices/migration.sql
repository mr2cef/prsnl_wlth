-- Yahoo quotes London listings in pence (GBp). Prices are now stored in pounds when
-- they are loaded; this converts rows cached before, so FX lookups find GBP.
UPDATE "PriceCache"
SET "open" = "open" / 100.0,
    "high" = "high" / 100.0,
    "low" = "low" / 100.0,
    "close" = "close" / 100.0,
    "currency" = 'GBP'
WHERE "currency" IN ('GBp', 'GBX');

UPDATE "Stock" SET "currency" = 'GBP' WHERE "currency" IN ('GBp', 'GBX');
