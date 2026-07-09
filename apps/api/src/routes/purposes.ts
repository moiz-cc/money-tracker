import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler";
import { ApiError, isUniqueConstraintError } from "../lib/errors";
import { prisma } from "../lib/prisma";
import { createPurposeSchema, updatePurposeSchema } from "../validators/purpose";

export const purposesRouter = Router();

const DEFAULT_PURPOSE_NAME = "General";

async function withTotals(userId: string, purposeId: string) {
  const [received, sent] = await Promise.all([
    prisma.transaction.aggregate({
      where: { userId, purposeId, type: "IN" },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: { userId, purposeId, type: "OUT" },
      _sum: { amount: true },
    }),
  ]);

  const receivedTotal = received._sum.amount ?? 0;
  const sentTotal = sent._sum.amount ?? 0;

  return {
    received: receivedTotal,
    sent: sentTotal,
    remaining: receivedTotal - sentTotal,
    isOverspent: sentTotal > receivedTotal,
  };
}

purposesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const userId = req.userId as string;
    const purposes = await prisma.purpose.findMany({
      where: { userId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    });

    const withComputed = await Promise.all(
      purposes.map(async (purpose) => ({
        ...purpose,
        ...(await withTotals(userId, purpose.id)),
      }))
    );

    res.json(withComputed);
  })
);

purposesRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const userId = req.userId as string;
    const data = createPurposeSchema.parse(req.body);

    const existing = await prisma.purpose.findUnique({
      where: { userId_name: { userId, name: data.name } },
    });
    if (existing) {
      throw ApiError.conflict("A purpose with this name already exists");
    }

    let purpose;
    try {
      purpose = await prisma.purpose.create({
        data: {
          userId,
          name: data.name,
          color: data.color ?? "#1D5C3F",
        },
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw ApiError.conflict("A purpose with this name already exists");
      }
      throw err;
    }

    res.status(201).json({ ...purpose, received: 0, sent: 0, remaining: 0, isOverspent: false });
  })
);

purposesRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const userId = req.userId as string;
    const { id } = req.params;
    const data = updatePurposeSchema.parse(req.body);

    const purpose = await prisma.purpose.findFirst({ where: { id, userId } });
    if (!purpose) throw ApiError.notFound("Purpose not found");

    if (purpose.isDefault && data.name && data.name !== purpose.name) {
      throw ApiError.forbidden("The General purpose cannot be renamed");
    }

    if (data.name) {
      const existing = await prisma.purpose.findUnique({
        where: { userId_name: { userId, name: data.name } },
      });
      if (existing && existing.id !== id) {
        throw ApiError.conflict("A purpose with this name already exists");
      }
    }

    let updated;
    try {
      updated = await prisma.purpose.update({ where: { id }, data });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw ApiError.conflict("A purpose with this name already exists");
      }
      throw err;
    }
    res.json({ ...updated, ...(await withTotals(userId, updated.id)) });
  })
);

purposesRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const userId = req.userId as string;
    const { id } = req.params;

    const purpose = await prisma.purpose.findFirst({ where: { id, userId } });
    if (!purpose) throw ApiError.notFound("Purpose not found");

    if (purpose.isDefault) {
      throw ApiError.forbidden("The General purpose cannot be deleted");
    }

    const general = await prisma.purpose.findFirst({
      where: { userId, isDefault: true },
    });
    if (!general) {
      throw ApiError.notFound("General purpose not found for this account");
    }

    await prisma.$transaction([
      prisma.transaction.updateMany({
        where: { userId, purposeId: id },
        data: { purposeId: general.id },
      }),
      prisma.purpose.delete({ where: { id } }),
    ]);

    res.json({ success: true, reassignedTo: general.id });
  })
);
