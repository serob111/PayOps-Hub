import { z } from "npm:zod@3.23.8";

export const uuidSchema = z.string().uuid();

export const sendSmsSchema = z.object({
  org_id: uuidSchema,
  contact_id: uuidSchema.optional(),
  to: z.string().min(8),
  body: z.string().min(1)
});

export const sendEmailSchema = z.object({
  org_id: uuidSchema,
  contact_id: uuidSchema.optional(),
  to: z.string().email(),
  subject: z.string().min(1),
  html: z.string().min(1)
});

export const rotateApiKeySchema = z.object({
  org_id: uuidSchema,
  label: z.string().min(1)
});
