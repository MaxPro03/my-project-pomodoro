-- DropIndex
DROP INDEX "Session_clientId_key";

-- CreateIndex
CREATE UNIQUE INDEX "Session_userId_clientId_key" ON "Session"("userId", "clientId");
