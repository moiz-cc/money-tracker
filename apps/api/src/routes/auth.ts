import bcrypt from "bcryptjs";
import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler";
import { ApiError, isUniqueConstraintError } from "../lib/errors";
import { signToken } from "../lib/jwt";
import { prisma } from "../lib/prisma";
import { loginSchema, registerSchema } from "../validators/auth";

export const authRouter = Router();

const DEFAULT_PURPOSE_NAME = "General";

authRouter.post(
  "/register",
  asyncHandler(async (req, res) => {
    const { name, email, password } = registerSchema.parse(req.body);

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw ApiError.conflict("An account with this email already exists");
    }

    const passwordHash = await bcrypt.hash(password, 10);

    let user;
    try {
      user = await prisma.user.create({
        data: {
          name,
          email,
          passwordHash,
          purposes: {
            create: {
              name: DEFAULT_PURPOSE_NAME,
              color: "#1D5C3F",
              isDefault: true,
            },
          },
        },
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw ApiError.conflict("An account with this email already exists");
      }
      throw err;
    }

    const token = signToken({ userId: user.id });

    res.status(201).json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        currencySymbol: user.currencySymbol,
      },
    });
  })
);

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw ApiError.unauthorized("Invalid email or password");
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw ApiError.unauthorized("Invalid email or password");
    }

    const token = signToken({ userId: user.id });

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        currencySymbol: user.currencySymbol,
      },
    });
  })
);
