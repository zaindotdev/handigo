-- Preserve overdue service requests while preventing new bids.
ALTER TYPE "ServiceStatus" ADD VALUE 'EXPIRED';
