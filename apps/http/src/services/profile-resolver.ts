import { prisma } from "@handigo/db";

export async function resolveCustomerProfileId(userId: string): Promise<string> {
  const profile = await prisma.customerProfile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!profile) throw new Error("Customer profile not found");
  return profile.id;
}

export async function resolveTechnicianProfileId(userId: string): Promise<string> {
  const profile = await prisma.technicianProfile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!profile) throw new Error("Technician profile not found");
  return profile.id;
}

export async function getCustomerUserId(customerProfileId: string): Promise<string> {
  const profile = await prisma.customerProfile.findUnique({
    where: { id: customerProfileId },
    select: { userId: true },
  });
  if (!profile) throw new Error("Customer profile not found");
  return profile.userId;
}

export async function getTechnicianUserId(technicianProfileId: string): Promise<string> {
  const profile = await prisma.technicianProfile.findUnique({
    where: { id: technicianProfileId },
    select: { userId: true },
  });
  if (!profile) throw new Error("Technician profile not found");
  return profile.userId;
}
