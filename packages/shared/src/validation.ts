import { z } from "zod";

export const uuidSchema = z.string().uuid();

export const orgIdSchema = z.object({
  org_id: uuidSchema
});

export const contactCreateSchema = z.object({
  org_id: uuidSchema,
  name: z.string().min(1),
  phone_e164: z.string().min(8).optional(),
  email: z.string().email().optional()
});

export const messageCreateSchema = z.object({
  org_id: uuidSchema,
  contact_id: uuidSchema,
  channel: z.enum(["sms", "email"]),
  payload_json: z.record(z.unknown()).default({})
});

export const secretUpsertSchema = z.object({
  org_id: uuidSchema,
  type: z.string().min(2),
  plaintext_value: z.string().min(1)
});

export const apiKeyCreateSchema = z.object({
  org_id: uuidSchema,
  label: z.string().min(1)
});
