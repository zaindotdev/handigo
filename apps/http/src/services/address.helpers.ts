import { prisma, type Prisma } from "@handigo/db";

type AddressData = {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
};

type DatabaseClient = typeof prisma | Prisma.TransactionClient;

export function getPrimaryAddress(client: DatabaseClient, userId: string) {
  return client.address.findFirst({
    where: { userId, isPrimary: true },
  });
}

export async function upsertPrimaryAddress(
  client: DatabaseClient,
  userId: string,
  address: AddressData | Partial<AddressData>,
) {
  const existing = await getPrimaryAddress(client, userId);
  if (existing) {
    return client.address.update({
      where: { id: existing.id },
      data: address,
    });
  }

  return client.address.create({
    data: {
      ...requireCompleteAddress(address),
      userId,
      label: "Home",
      isPrimary: true,
    },
  });
}

function requireCompleteAddress(address: Partial<AddressData>): AddressData {
  const required = ["street", "city", "state", "zipCode", "country"] as const;
  const missing = required.filter((field) => !address[field]);
  if (missing.length) {
    throw new Error(
      `Cannot create address: missing required field(s): ${missing.join(", ")}`,
    );
  }
  return address as AddressData;
}
