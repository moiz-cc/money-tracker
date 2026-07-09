import { z } from "zod";

export const transactionTypeSchema = z.enum(["IN", "OUT"]);

export const createTransactionSchema = z.object({
  purposeId: z.string().min(1, "Purpose is required"),
  type: transactionTypeSchema,
  amount: z
    .number({ invalid_type_error: "Amount must be a number" })
    .positive("Amount must be greater than 0")
    .max(1_000_000_000, "Amount is too large"),
  note: z.string().trim().max(300).optional().nullable(),
  recipient: z.string().trim().max(120).optional().nullable(),
  date: z.coerce.date().optional(),
});

export const updateTransactionSchema = z
  .object({
    purposeId: z.string().min(1).optional(),
    type: transactionTypeSchema.optional(),
    amount: z
      .number({ invalid_type_error: "Amount must be a number" })
      .positive("Amount must be greater than 0")
      .max(1_000_000_000, "Amount is too large")
      .optional(),
    note: z.string().trim().max(300).optional().nullable(),
    recipient: z.string().trim().max(120).optional().nullable(),
    date: z.coerce.date().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

export const listTransactionsQuerySchema = z.object({
  type: transactionTypeSchema.optional(),
  purposeId: z.string().min(1).optional(),
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "month must be in YYYY-MM format")
    .optional(),
});
