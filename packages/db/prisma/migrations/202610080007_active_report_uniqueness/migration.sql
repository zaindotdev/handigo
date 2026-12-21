-- Existing duplicates make this build fail without deleting or modifying reports.
-- Run the documented duplicate preflight and reconcile records before applying.
-- Single statement: Prisma can execute it without an implicit multi-statement transaction.
-- Concurrent writes can still cause failure; inspect/drop an invalid index concurrently
-- before retrying. Brief metadata locks and additional IO remain possible.
CREATE UNIQUE INDEX CONCURRENTLY "Report_active_target_key"
ON "Report" ("reporterId", "targetType", "targetId")
WHERE status IN ('OPEN', 'UNDER_REVIEW');
-- Rollback intent: DROP INDEX CONCURRENTLY "Report_active_target_key";