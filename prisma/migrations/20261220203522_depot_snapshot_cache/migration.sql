-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_DepotSnapshot" (
    "depotId" TEXT NOT NULL PRIMARY KEY,
    "points" TEXT NOT NULL,
    "basis" TEXT NOT NULL,
    "staleFrom" TEXT,
    CONSTRAINT "DepotSnapshot_depotId_fkey" FOREIGN KEY ("depotId") REFERENCES "Depot" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
-- DepotSnapshot is a cache and was never written: old rows are dropped, not copied
DROP TABLE "DepotSnapshot";
ALTER TABLE "new_DepotSnapshot" RENAME TO "DepotSnapshot";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

