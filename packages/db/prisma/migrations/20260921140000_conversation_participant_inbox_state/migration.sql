-- Add per-user conversation inbox state without modifying message history or
-- removing any existing participant rows.
ALTER TABLE "ConversationParticipant"
  ADD COLUMN "pinnedAt" TIMESTAMP(3),
  ADD COLUMN "clearedAt" TIMESTAMP(3),
  ADD COLUMN "markedUnread" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX "ConversationParticipant_userId_pinnedAt_idx"
  ON "ConversationParticipant"("userId", "pinnedAt");

CREATE INDEX "ConversationParticipant_userId_clearedAt_idx"
  ON "ConversationParticipant"("userId", "clearedAt");
