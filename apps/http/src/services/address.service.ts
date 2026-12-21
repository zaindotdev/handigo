import { prisma } from "@handigo/db";
import { createUserAddressSchema, updateUserAddressSchema } from "validations";
import { cached, invalidateCache } from "./cache/cache.service";

export class AddressService {
  static list(userId: string) {
    return cached(`user:${userId}:addresses`, 60, () =>
      prisma.address.findMany({
        where: { userId },
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
      }),
    );
  }

  static async create(userId: string, input: unknown) {
    const data = createUserAddressSchema.parse(input);
    const result = await prisma.address.create({
      data: { ...data, userId, isPrimary: false },
    });
    await invalidateCache(`user:${userId}:addresses`);
    return result;
  }

  static async update(userId: string, id: string, input: unknown) {
    const data = updateUserAddressSchema.parse(input);
    const result = await prisma.address.updateMany({
      where: { id, userId },
      data,
    });
    if (!result.count) throw new Error("Address not found");
    const address = await prisma.address.findUniqueOrThrow({ where: { id } });
    await invalidateCache(`user:${userId}:addresses`);
    return address;
  }

  static async remove(userId: string, id: string) {
    const result = await prisma.address.deleteMany({
      where: { id, userId, isPrimary: false },
    });
    if (result.count) {
      await invalidateCache(`user:${userId}:addresses`);
      return;
    }
    const address = await prisma.address.findFirst({ where: { id, userId } });
    if (address?.isPrimary)
      throw new Error("Primary address cannot be removed");
    throw new Error("Address not found");
  }
}
