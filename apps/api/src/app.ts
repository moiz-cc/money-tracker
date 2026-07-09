import cors from "cors";
import express from "express";
import { requireAuth } from "./middleware/auth";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { authRouter } from "./routes/auth";
import { meRouter } from "./routes/me";
import { purposesRouter } from "./routes/purposes";
import { summaryRouter } from "./routes/summary";
import { transactionsRouter } from "./routes/transactions";

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get("/health", (_req, res) => res.json({ ok: true }));

  app.use("/auth", authRouter);
  app.use("/me", requireAuth, meRouter);
  app.use("/purposes", requireAuth, purposesRouter);
  app.use("/transactions", requireAuth, transactionsRouter);
  app.use("/summary", requireAuth, summaryRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
