import { prisma } from "@handigo/db";
import { TechnicianProfileService } from "./technician-profile.service";
import { invalidateCachedUser } from "./cache/user-cache.service";
import { AppError } from "../utils/error-handler";

export class AdminService {
  static async dashboard() {
    const [
      users,
      activeJobs,
      completedJobs,
      openDisputes,
      pendingVerifications,
      customers,
      technicians,
      suspendedUsers,
      recentDisputes,
      recentVerifications,
      recentUsers,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.serviceRequest.count({ where: { status: "IN_PROGRESS" } }),
      prisma.serviceRequest.count({ where: { status: "COMPLETED" } }),
      prisma.dispute.count({
        where: { status: { in: ["OPEN", "UNDER_REVIEW"] } },
      }),
      prisma.verification.count({ where: { status: "PENDING" } }),
      prisma.user.count({ where: { role: "CUSTOMER" } }),
      prisma.user.count({ where: { role: "TECHNICIAN" } }),
      prisma.user.count({ where: { status: "SUSPENDED" } }),
      prisma.dispute.findMany({
        where: { status: { in: ["OPEN", "UNDER_REVIEW"] } },
        include: {
          openedBy: { select: { firstName: true, lastName: true, role: true } },
          serviceRequest: { select: { title: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.verification.findMany({
        where: { status: "PENDING" },
        include: {
          technician: {
            select: {
              user: {
                select: { firstName: true, lastName: true, email: true },
              },
            },
          },
        },
        orderBy: { submittedAt: "desc" },
        take: 5,
      }),
      prisma.user.findMany({
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
          status: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
    ]);
    return {
      users,
      activeJobs,
      completedJobs,
      openDisputes,
      pendingVerifications,
      customers,
      technicians,
      suspendedUsers,
      recentDisputes,
      recentVerifications,
      recentUsers,
    };
  }

  static async listUsers(input: {
    page: number;
    limit: number;
    query?: string;
    role?: "CUSTOMER" | "TECHNICIAN" | "ADMIN";
    status?: "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
  }) {
    const where = {
      ...(input.role ? { role: input.role } : {}),
      ...(input.status ? { status: input.status } : {}),
      ...(input.query
        ? {
            OR: [
              {
                firstName: {
                  contains: input.query,
                  mode: "insensitive" as const,
                },
              },
              {
                lastName: {
                  contains: input.query,
                  mode: "insensitive" as const,
                },
              },
              {
                email: { contains: input.query, mode: "insensitive" as const },
              },
            ],
          }
        : {}),
    };
    const [items, total] = await prisma.$transaction([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
          status: true,
          emailVerified: true,
          authProvider: true,
          hadOnboarded: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { createdAt: "desc" },
        skip: (input.page - 1) * input.limit,
        take: input.limit,
      }),
      prisma.user.count({ where }),
    ]);
    return { items, total, page: input.page, limit: input.limit };
  }

  static async getUser(id: string) {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        status: true,
        emailVerified: true,
        authProvider: true,
        hadOnboarded: true,
        createdAt: true,
        updatedAt: true,
        addresses: {
          where: { isPrimary: true },
          take: 1,
        },
        customerProfile: {
          select: {
            phone: true,
            _count: { select: { serviceRequests: true, ratings: true } },
          },
        },
        technicianProfile: {
          select: {
            phone: true,
            bio: true,
            experienceYears: true,
            availabilityStatus: true,
            serviceRadiusInKm: true,
            verification: { select: { status: true, submittedAt: true } },
            serviceCategories: { select: { id: true, name: true } },
            _count: {
              select: { serviceRequests: true, bids: true, ratings: true },
            },
          },
        },
        _count: {
          select: {
            messages: true,
            notifications: true,
            disputesOpened: true,
          },
        },
      },
    });
    if (!user) throw new AppError("User not found", 404);
    const { addresses, ...account } = user;
    const address = addresses[0] ?? null;
    return {
      ...account,
      customerProfile: account.customerProfile
        ? { ...account.customerProfile, address }
        : null,
      technicianProfile: account.technicianProfile
        ? { ...account.technicianProfile, address }
        : null,
    };
  }

  static async updateUserStatus(
    id: string,
    adminId: string,
    status: "ACTIVE" | "SUSPENDED" | "DEACTIVATED",
  ) {
    if (id === adminId)
      throw new AppError("You cannot change your own account status", 409);
    const user = await prisma.user.findUnique({
      where: { id },
      select: { role: true },
    });
    if (!user) throw new AppError("User not found", 404);
    if (user.role === "ADMIN")
      throw new AppError("Admin accounts cannot be changed here", 403);
    const updated = await prisma.user.update({
      where: { id },
      data: { status },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        status: true,
      },
    });
    await invalidateCachedUser(id);
    return updated;
  }

  static async listVerifications(input: {
    page: number;
    limit: number;
    status?: "PENDING" | "APPROVED" | "REJECTED";
  }) {
    const where = input.status ? { status: input.status } : {};
    const [items, total] = await prisma.$transaction([
      prisma.verification.findMany({
        where,
        include: {
          technician: {
            select: {
              userId: true,
              phone: true,
              bio: true,
              experienceYears: true,
              user: {
                select: { firstName: true, lastName: true, email: true },
              },
            },
          },
          reviewedBy: { select: { firstName: true, lastName: true } },
        },
        orderBy: { submittedAt: "desc" },
        skip: (input.page - 1) * input.limit,
        take: input.limit,
      }),
      prisma.verification.count({ where }),
    ]);
    return { items, total, page: input.page, limit: input.limit };
  }

  static async reviewVerification(
    verificationId: string,
    adminId: string,
    status: "APPROVED" | "REJECTED",
    reason?: string,
  ) {
    const verification = await prisma.verification.findUnique({
      where: { id: verificationId },
      select: { technician: { select: { userId: true } } },
    });
    if (!verification) throw new AppError("Verification not found", 404);
    return TechnicianProfileService.reviewVerification(
      verification.technician.userId,
      adminId,
      status,
      reason,
    );
  }
}
