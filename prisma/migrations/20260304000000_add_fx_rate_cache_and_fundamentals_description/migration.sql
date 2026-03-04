-- AlterTable
ALTER TABLE "FundamentalsCache" ADD COLUMN "description" TEXT;

-- CreateTable
CREATE TABLE "FxRateCache" (
    "fromCurrency" TEXT NOT NULL,
    "toCurrency" TEXT NOT NULL,
    "rate" DECIMAL NOT NULL,
    "fetchedAt" DATETIME NOT NULL,

    PRIMARY KEY ("fromCurrency", "toCurrency")
);
