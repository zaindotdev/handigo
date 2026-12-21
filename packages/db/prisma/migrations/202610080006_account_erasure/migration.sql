-- New empty tables only. Rollback: finish/reconcile pending erasures before dropping
-- AccountErasureTask; export non-personal audit counts if required, then drop ErasureAudit.
CREATE TABLE "AccountErasureTask" (
  "requestId" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "assets" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "AccountErasureTask_userId_key" ON "AccountErasureTask"("userId");
CREATE TABLE "ErasureAudit" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "assetCount" INTEGER NOT NULL,
  "actions" JSONB NOT NULL
);