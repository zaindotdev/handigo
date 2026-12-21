import { prisma } from "@handigo/db";
import { AppError } from "../utils/error-handler";

export async function requireApprovedTechnician(userId: string) {
  const technician = await prisma.technicianProfile.findUnique({
    where: { userId },
    select: {
      id: true,
      verification: { select: { status: true } },
      serviceCategories: { select: { id: true } },
    },
  });
  if (technician?.verification?.status !== "APPROVED") {
    throw new AppError(
      "Complete identity verification and wait for approval before discovering jobs or sending offers.",
      403,
      "VERIFICATION_REQUIRED",
    );
  }
  return technician;
}
