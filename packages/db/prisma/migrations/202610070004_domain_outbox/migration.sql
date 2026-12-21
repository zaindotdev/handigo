-- Additive table. Rollback intent: drain the outbox, stop its producers and relay,
-- then DROP TABLE "OutboxEvent". Existing domain records are untouched.
CREATE TABLE "OutboxEvent" (
  "id" TEXT NOT NULL,
  "event" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deliveredAt" TIMESTAMP(3),
  CONSTRAINT "OutboxEvent_pkey" PRIMARY KEY ("id")
);
-- This is a new empty table; no existing application rows are locked.
CREATE INDEX "OutboxEvent_deliveredAt_createdAt_idx" ON "OutboxEvent" ("deliveredAt", "createdAt");