import type { Prisma } from "@handigo/db";
import type { HandigoEvents } from "@handigo/events";

export async function recordDomainEvent<K extends keyof HandigoEvents>(
  tx: Prisma.TransactionClient,
  event: K,
  payload: HandigoEvents[K],
) {
  await tx.outboxEvent.create({
    data: { event, payload: payload as unknown as Prisma.InputJsonValue },
  });
}
