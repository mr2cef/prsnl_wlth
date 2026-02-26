/*
  Warnings:

  - You are about to drop the column `projectionYears` on the `DcfOverride` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_DcfOverride" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "ticker" TEXT NOT NULL,
    "baseFcf" DECIMAL,
    "growthRate1" DECIMAL,
    "growthRate2" DECIMAL,
    "terminalGrowthRate" DECIMAL,
    "discountRate" DECIMAL,
    "stage1Years" INTEGER,
    "stage2Years" INTEGER,
    "notes" TEXT,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DcfOverride_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_DcfOverride" ("discountRate", "growthRate1", "growthRate2", "id", "notes", "ticker", "updatedAt", "userId") SELECT "discountRate", "growthRate1", "growthRate2", "id", "notes", "ticker", "updatedAt", "userId" FROM "DcfOverride";
DROP TABLE "DcfOverride";
ALTER TABLE "new_DcfOverride" RENAME TO "DcfOverride";
CREATE UNIQUE INDEX "DcfOverride_userId_ticker_key" ON "DcfOverride"("userId", "ticker");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
