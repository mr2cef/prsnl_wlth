-- CreateTable
CREATE TABLE "DepotShare" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "depotId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessLevel" TEXT NOT NULL DEFAULT 'read',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DepotShare_depotId_fkey" FOREIGN KEY ("depotId") REFERENCES "Depot" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DepotShare_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "DepotShare_depotId_idx" ON "DepotShare"("depotId");

-- CreateIndex
CREATE INDEX "DepotShare_userId_idx" ON "DepotShare"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "DepotShare_depotId_userId_key" ON "DepotShare"("depotId", "userId");
