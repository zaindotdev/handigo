import { prisma, type Prisma, type OutboxEvent } from "@handigo/db";
import type { DomainEventJob } from "@handigo/jobs";

export type OutboxPublisher = (row: OutboxEvent) => Promise<void>;

// One short transaction per row keeps locks bounded while concurrent relays skip it.
// If Redis accepts a job and the process dies before commit, its stable job ID
// suppresses a second enqueue when the still-pending row is retried.
export async function relayOutbox(publish: OutboxPublisher, limit = 25) {
  let delivered = 0;
  for (let index = 0; index < limit; index++) {
    const found = await prisma.$transaction(
      async (tx: Prisma.TransactionClient) => {
        const rows = await tx.$queryRaw<OutboxEvent[]>`
        SELECT * FROM "OutboxEvent" WHERE "deliveredAt" IS NULL
        ORDER BY "createdAt", id FOR UPDATE SKIP LOCKED LIMIT 1
      `;
        const row = rows[0];
        if (!row) return false;
        await publish(row);
        await tx.outboxEvent.update({
          where: { id: row.id },
          data: { deliveredAt: new Date() },
        });
        return true;
      },
      { timeout: 10000 },
    );
    if (!found) break;
    delivered++;
  }
  return delivered;
}

export function outboxJob(row: OutboxEvent): DomainEventJob {
  return {
    event: row.event,
    changeId: row.id,
    payload: row.payload,
  } as unknown as DomainEventJob;
}

export function outboxJobOptions(id: string) {
  // Retain completed/failed jobs to deduplicate a relay retry after DB rollback.
  // An operator must not remove a job while its outbox row is undelivered.
  return {
    jobId: `outbox-${id}`,
    removeOnComplete: false,
    removeOnFail: false,
  };
}
