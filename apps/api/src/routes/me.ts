import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler";
import { ApiError } from "../lib/errors";
import { prisma } from "../lib/prisma";
import { updateMeSchema } from "../validators/auth";

export const meRouter = Router();

meRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) throw ApiError.notFound("User not found");

    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      currencySymbol: user.currencySymbol,
      createdAt: user.createdAt,
    });
  })
);

meRouter.patch(
  "/",
  asyncHandler(async (req, res) => {
    const data = updateMeSchema.parse(req.body);

    const user = await prisma.user.update({
      where: { id: req.userId },
      data,
    });

    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      currencySymbol: user.currencySymbol,
      createdAt: user.createdAt,
    });
  })
);
