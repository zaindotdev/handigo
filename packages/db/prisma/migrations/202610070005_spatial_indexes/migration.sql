-- Must run outside a transaction: concurrent builds allow existing writes.
-- Each build takes brief metadata locks and extra IO; monitor long transactions.
-- Rollback intent: DROP INDEX CONCURRENTLY for each new index below.
CREATE INDEX CONCURRENTLY "CustomerProfile_location_idx" ON "CustomerProfile" USING GIST ("location");
CREATE INDEX CONCURRENTLY "TechnicianProfile_currentLocation_idx" ON "TechnicianProfile" USING GIST ("currentLocation");
CREATE INDEX CONCURRENTLY "ServiceRequest_jobLocation_idx" ON "ServiceRequest" USING GIST ("jobLocation");