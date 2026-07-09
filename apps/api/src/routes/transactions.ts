import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler";
import { ApiError } from "../lib/errors";
import { prisma } from "../lib/prisma";
import {
  createTransactionSchema,
  listTransactionsQuerySchema,
  updateTransactionSchema,
} from "../validators/transaction";

export const transactionsRouter = Router();

function monthRange(month: string): { gte: Date; lt: Date } {
  const [year, mon] = month.split("-").map(Number);
  const gte = new Date(Date.UTC(year, mon - 1, 1));
  const lt = new Date(Date.UTC(mon === 12 ? year + 1 : year, mon === 12 ? 0 : mon, 1));
  return { gte, lt };
}

async function assertPurposeOwnership(userId: string, purposeId: string) {
  const purpose = await prisma.purpose.findFirst({ where: { id: purposeId, userId } });
  if (!purpose) throw ApiError.badRequest("Purpose not found");
  return purpose;
}

transactionsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const userId = req.userId as string;
    const query = listTransactionsQuerySchema.parse(req.query);

    const where: Record<string, unknown> = { userId };
    if (query.type) where.type = query.type;
    if (query.purposeId) where.purposeId = query.purposeId;
    if (query.month) where.date = monthRange(query.month);

    const transactions = await prisma.transaction.findMany({
      where,
      orderBy: { date: "desc" },
      include: { purpose: { select: { id: true, name: true, color: true } } },
    });

    res.json(transactions);
  })
);

transactionsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const userId = req.userId as string;
    const { id } = req.params;

    const transaction = await prisma.transaction.findFirst({
      where: { id, userId },
      include: { purpose: { select: { id: true, name: true, color: true } } },
    });
    if (!transaction) throw ApiError.notFound("Transaction not found");

    res.json(transaction);
  })
);

transactionsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const userId = req.userId as string;
    const data = createTransactionSchema.parse(req.body);

    await assertPurposeOwnership(userId, data.purposeId);

    const transaction = await prisma.transaction.create({
      data: {
        userId,
        purposeId: data.purposeId,
        type: data.type,
        amount: Math.round(data.amount * 100) / 100,
        note: data.note ?? null,
        recipient: data.recipient ?? null,
        date: data.date ?? new Date(),
      },
      include: { purpose: { select: { id: true, name: true, color: true } } },
    });

    res.status(201).json(transaction);
  })
);

transactionsRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const userId = req.userId as string;
    const { id } = req.params;
    const data = updateTransactionSchema.parse(req.body);

    const existing = await prisma.transaction.findFirst({ where: { id, userId } });
    if (!existing) throw ApiError.notFound("Transaction not found");

    if (data.purposeId) {
      await assertPurposeOwnership(userId, data.purposeId);
    }

    const transaction = await prisma.transaction.update({
      where: { id },
      data: {
        purposeId: data.purposeId,
        type: data.type,
        amount: data.amount !== undefined ? Math.round(data.amount * 100) / 100 : undefined,
        note: data.note === undefined ? undefined : data.note,
        recipient: data.recipient === undefined ? undefined : data.recipient,
        date: data.date,
      },
      include: { purpose: { select: { id: true, name: true, color: true } } },
    });

    res.json(transaction);
  })
);

transactionsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const userId = req.userId as string;
    const { id } = req.params;

    const existing = await prisma.transaction.findFirst({ where: { id, userId } });
    if (!existing) throw ApiError.notFound("Transaction not found");

    await prisma.transaction.delete({ where: { id } });
    res.json({ success: true });
  })
);
