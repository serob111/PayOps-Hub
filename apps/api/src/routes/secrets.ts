import { Router } from "express";
import { z } from "zod";

import { encrypt } from "@payflow/shared";

import { env } from "../config/env";
import { supabaseService } from "../config/supabase";
import { requireAuth, requireOrgAdmin } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import type { AuthedRequest } from "../types";

const router = Router();

const upsertSchema = z.object({
  org_id: z.string().uuid(),
  type: z.string().min(2),
  plaintext_value: z.string().min(1)
});

router.get("/", requireAuth, requireOrgAdmin, async (req: AuthedRequest, res) => {
  const orgId = req.query.org_id as string;
  const { data, error } = await supabaseService
    .from("secrets")
    .select("id, org_id, type, created_at")
    .eq("org_id", orgId)
    .order("created_at", { ascending: false });
  if (error) {
    return res
      .status(500)
      .json({ error: { code: "server_error", message: "Failed to load secrets" } });
  }
  return res.json({ data });
});

router.post(
  "/",
  requireAuth,
  validateBody(upsertSchema),
  requireOrgAdmin,
  async (req: AuthedRequest, res) => {
    const encrypted = encrypt(req.body.plaintext_value, env.ENCRYPTION_KEY_BASE64);
    const { data, error } = await supabaseService
      .from("secrets")
      .insert({
        org_id: req.body.org_id,
        type: req.body.type,
        encrypted_value: encrypted
      })
      .select("id, org_id, type, created_at")
      .limit(1);
    if (error || !data || data.length === 0) {
      return res
        .status(500)
        .json({ error: { code: "server_error", message: "Failed to store secret" } });
    }
    return res.status(201).json({ data: data[0] });
  }
);

export default router;
