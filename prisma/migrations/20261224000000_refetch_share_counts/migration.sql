-- Cached share counts may only cover one share class (#118). Older than the 7 days they
-- count as fresh, so each stock's values are fetched again on the next visit.
UPDATE "FundamentalsCache" SET "fetchedAt" = strftime('%Y-%m-%dT%H:%M:%f+00:00', 'now', '-8 days');
