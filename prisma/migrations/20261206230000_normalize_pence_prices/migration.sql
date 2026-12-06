-- Yahoo quotes London (and Johannesburg, Tel Aviv) listings in the minor unit. Prices
-- are now stored in the major unit when they are loaded; this converts rows cached
-- before, so FX lookups find an ISO currency.
UPDATE "PriceCache"
SET "open" = "open" / 100.0,
    "high" = "high" / 100.0,
    "low" = "low" / 100.0,
    "close" = "close" / 100.0,
    "currency" = CASE "currency" WHEN 'ZAc' THEN 'ZAR' WHEN 'ILA' THEN 'ILS' ELSE 'GBP' END
WHERE "currency" IN ('GBp', 'GBX', 'ZAc', 'ILA');

UPDATE "Stock"
SET "currency" = CASE "currency" WHEN 'ZAc' THEN 'ZAR' WHEN 'ILA' THEN 'ILS' ELSE 'GBP' END
WHERE "currency" IN ('GBp', 'GBX', 'ZAc', 'ILA');

-- Dividend amounts are already in the major unit; only the label is wrong
UPDATE "Dividend"
SET "currency" = CASE "currency" WHEN 'ZAc' THEN 'ZAR' WHEN 'ILA' THEN 'ILS' ELSE 'GBP' END
WHERE "currency" IN ('GBp', 'GBX', 'ZAc', 'ILA');
