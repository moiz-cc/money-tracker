import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler";
import { prisma } from "../lib/prisma";

export const summaryRouter = Router();

async function sumByType(userId: string, type: "IN" | "OUT", extraWhere: Record<string, unknown> = {}) {
  const result = await prisma.transaction.aggregate({
    where: { userId, type, ...extraWhere },
    _sum: { amount: true },
  });
  return result._sum.amount ?? 0;
}

summaryRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const userId = req.userId as string;

    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));

    const [totalReceived, totalSent, monthReceived, monthSent, purposes] = await Promise.all([
      sumByType(userId, "IN"),
      sumByType(userId, "OUT"),
      sumByType(userId, "IN", { date: { gte: monthStart, lt: monthEnd } }),
      sumByType(userId, "OUT", { date: { gte: monthStart, lt: monthEnd } }),
      prisma.purpose.findMany({
        where: { userId },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      }),
    ]);

    const perPurpose = await Promise.all(
      purposes.map(async (purpose) => {
        const [received, sent] = await Promise.all([
          sumByType(userId, "IN", { purposeId: purpose.id }),
          sumByType(userId, "OUT", { purposeId: purpose.id }),
        ]);
        return {
          id: purpose.id,
          name: purpose.name,
          color: purpose.color,
          isDefault: purpose.isDefault,
          received,
          sent,
          remaining: received - sent,
          isOverspent: sent > received,
        };
      })
    );

    res.json({
      balance: totalReceived - totalSent,
      totalReceived,
      totalSent,
      currentMonth: {
        month: `${monthStart.getUTCFullYear()}-${String(monthStart.getUTCMonth() + 1).padStart(2, "0")}`,
        received: monthReceived,
        sent: monthSent,
        remaining: monthReceived - monthSent,
      },
      purposes: perPurpose,
    });
  })
);
