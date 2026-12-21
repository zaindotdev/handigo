import { prisma } from "@handigo/db";
import { createReportSchema, reportListSchema, reviewReportSchema } from "validations";
import { AppError } from "../utils/error-handler";

type Reporter = { id: string; role: "CUSTOMER" | "TECHNICIAN" | "ADMIN" };

async function assertVisibleTarget(reporter: Reporter, targetType: string, targetId: string) {
  if (targetType === "USER") {
    if (targetId === reporter.id) throw new AppError("You cannot report your own account", 400);
    const target = await prisma.user.findUnique({ where: { id: targetId }, select: { id: true } });
    if (!target) throw new AppError("Reported user not found", 404);
    return;
  }

  if (targetType === "TECHNICIAN_PROFILE") {
    const target = await prisma.technicianProfile.findUnique({
      where: { id: targetId },
      select: { userId: true },
    });
    if (!target) throw new AppError("Reported profile not found", 404);
    if (target.userId === reporter.id)
      throw new AppError("You cannot report your own profile", 400);
    return;
  }

  if (targetType === "MESSAGE") {
    const target = await prisma.message.findFirst({
      where: {
        id: targetId,
        conversation: {
          participants: { some: { userId: reporter.id, leftAt: null } },
        },
      },
      select: { senderId: true },
    });
    if (!target) throw new AppError("Message not found or unavailable", 404);
    if (target.senderId === reporter.id)
      throw new AppError("You cannot report your own message", 400);
    return;
  }

  if (targetType === "RATING") {
    const target = await prisma.rating.findFirst({
      where: {
        id: targetId,
        OR: [
          { customerProfile: { userId: reporter.id } },
          { technicianProfile: { userId: reporter.id } },
        ],
      },
      select: { id: true },
    });
    if (!target) throw new AppError("Rating not found or unavailable", 404);
    return;
  }

  const target = await prisma.serviceRequest.findUnique({
    where: { id: targetId },
    select: { customer: { select: { userId: true } }, technician: { select: { userId: true } } },
  });
  if (!target) throw new AppError("Service request not found", 404);
  if (target.customer.userId === reporter.id || target.technician?.userId === reporter.id) {
    throw new AppError("Use the dispute flow for a job you are participating in", 400);
  }
}

export class ReportService {
  static async create(reporter: Reporter, input: unknown) {
    const data = createReportSchema.parse(input);
    await assertVisibleTarget(reporter, data.targetType, data.targetId);

    const existing = await prisma.report.findFirst({
      where: {
        reporterId: reporter.id,
        targetType: data.targetType,
        targetId: data.targetId,
        status: { in: ["OPEN", "UNDER_REVIEW"] },
      },
      select: { id: true },
    });
    if (existing) throw new AppError("You already have an active report for this item", 409);

    return prisma.report.create({
      data: { reporterId: reporter.id, ...data },
      include: { reporter: { select: { id: true, firstName: true, lastName: true, email: true } } },
    });
  }

  static async listMine(userId: string, query: unknown) {
    const { page, limit, status, targetType } = reportListSchema.parse(query);
    const where = {
      reporterId: userId,
      ...(status && { status }),
      ...(targetType && { targetType }),
    };
    const [items, total] = await prisma.$transaction([
      prisma.report.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.report.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  static async listAdmin(query: unknown) {
    const { page, limit, status, targetType } = reportListSchema.parse(query);
    const where = { ...(status && { status }), ...(targetType && { targetType }) };
    const [items, total] = await prisma.$transaction([
      prisma.report.findMany({
        where,
        include: {
          reporter: { select: { id: true, firstName: true, lastName: true, email: true } },
          reviewedBy: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.report.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  static async review(id: string, adminId: string, input: unknown) {
    const data = reviewReportSchema.parse(input);
    const existing = await prisma.report.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new AppError("Report not found", 404);
    return prisma.report.update({
      where: { id },
      data: {
        status: data.status,
        resolution: data.resolution ?? null,
        reviewedById: adminId,
        reviewedAt: new Date(),
      },
    });
  }
}
