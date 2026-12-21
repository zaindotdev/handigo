-- Allow conversations that are started directly from a professional profile.
ALTER TABLE "Conversation"
ALTER COLUMN "serviceRequestId" DROP NOT NULL,
ADD COLUMN "directKey" TEXT;

CREATE UNIQUE INDEX "Conversation_directKey_key"
ON "Conversation"("directKey");

-- Every conversation belongs to either a service request or one direct-user
-- pair. It cannot represent both forms at once.
ALTER TABLE "Conversation"
ADD CONSTRAINT "Conversation_source_check"
CHECK (num_nonnulls("serviceRequestId", "directKey") = 1);
