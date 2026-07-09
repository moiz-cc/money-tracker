import { z } from "zod";

export const createPurposeSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  color: z.string().trim().min(1).max(20).optional(),
});

export const updatePurposeSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    color: z.string().trim().min(1).max(20).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });
