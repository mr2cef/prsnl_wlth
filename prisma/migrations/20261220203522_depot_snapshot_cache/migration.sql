/*
  Warnings:

  - The primary key for the `DepotSnapshot` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `currency` on the `DepotSnapshot` table. All the data in the column will be lost.
  - You are about to drop the column `id` on the `DepotSnapshot` table. All the data in the column will be lost.
  - You are about to drop the column `marketValue` on the `DepotSnapshot` table. All the data in the column will be lost.
  - Added the required column `basis` to the `DepotSnapshot` table without a default value. This is not possible if the table is not empty.
  - Added the required column `cashBalance` to the `DepotSnapshot` table without a default value. This is not possible if the table is not empty.
  - Added the required column `dividendAccumulated` to the `DepotSnapshot` table without a default value. This is not possible if the table is not empty.
  - Added the required column `stockHoldings` to the `DepotSnapshot` table without a default value. This is not possible if the table is not empty.
  - Added the required column `totalDepotValue` to the `DepotSnapshot` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_DepotSnapshot" (
    "depotId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "basis" TEXT NOT NULL,
    "investedCapital" DECIMAL NOT NULL,
    "stockHoldings" DECIMAL NOT NULL,
    "cashBalance" DECIMAL NOT NULL,
    "totalDepotValue" DECIMAL NOT NULL,
    "dividendAccumulated" DECIMAL NOT NULL,
    "atCost" TEXT,

    PRIMARY KEY ("depotId", "date"),
    CONSTRAINT "DepotSnapshot_depotId_fkey" FOREIGN KEY ("depotId") REFERENCES "Depot" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
-- DepotSnapshot is a cache and was never written: old rows are dropped, not copied
DROP TABLE "DepotSnapshot";
ALTER TABLE "new_DepotSnapshot" RENAME TO "DepotSnapshot";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
