import { Router } from "express";
import { z } from "zod";

import { generateApiKey, hashApiKey } from "@payflow/shared";

import { supabaseService } from "../config/supabase";
import { requireAuth, requireOrgAdmin } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import type { AuthedRequest } from "../types";

const router = Router();

const createSchema = z.object({
  org_id: z.string().uuid(),
  label: z.string().min(1)
});

router.get("/", requireAuth, requireOrgAdmin, async (req: AuthedRequest, res) => {
  const orgId = req.query.org_id as string;
  const { data, error } = await supabaseService
    .from("api_keys")
    .select("id, org_id, label, last_used_at, created_at")
    .eq("org_id", orgId)
    .order("created_at", { ascending: false });
  if (error) {
    return res
      .status(500)
      .json({ error: { code: "server_error", message: "Failed to load api keys" } });
  }
  return res.json({ data });
});

router.post(
  "/",
  requireAuth,
  validateBody(createSchema),
  requireOrgAdmin,
  async (req: AuthedRequest, res) => {
    const plaintext = generateApiKey();
    const keyHash = hashApiKey(plaintext);

    const { data, error } = await supabaseService
      .from("api_keys")
      .insert({
        org_id: req.body.org_id,
        key_hash: keyHash,
        label: req.body.label
      })
      .select("id, org_id, label, created_at")
      .limit(1);

    if (error || !data || data.length === 0) {
      return res
        .status(500)
        .json({ error: { code: "server_error", message: "Failed to create api key" } });
    }

    return res.status(201).json({
      data: { ...data[0], api_key: plaintext }
    });
  }
);

router.delete("/:id", requireAuth, requireOrgAdmin, async (req: AuthedRequest, res) => {
  const orgId = req.query.org_id as string;
  const apiKeyId = req.params.id;
  const { error } = await supabaseService
    .from("api_keys")
    .delete()
    .eq("id", apiKeyId)
    .eq("org_id", orgId);
  if (error) {
    return res
      .status(500)
      .json({ error: { code: "server_error", message: "Failed to delete api key" } });
  }
  return res.status(204).send();
});

export default router;
