-- CreateTable
CREATE TABLE "FxRateHistory" (
    "fromCurrency" TEXT NOT NULL,
    "toCurrency" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "rate" DECIMAL NOT NULL,

    PRIMARY KEY ("fromCurrency", "toCurrency", "date")
);
