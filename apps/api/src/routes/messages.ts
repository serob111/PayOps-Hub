import { Router } from "express";
import { z } from "zod";

import { supabaseService } from "../config/supabase";
import { requireAuth, requireOrgMember } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import type { AuthedRequest } from "../types";

const router = Router();

const createSchema = z.object({
  org_id: z.string().uuid(),
  contact_id: z.string().uuid().optional(),
  channel: z.enum(["sms", "email"]),
  payload_json: z.record(z.unknown()).default({})
});

router.get("/", requireAuth, requireOrgMember, async (req: AuthedRequest, res) => {
  const orgId = req.query.org_id as string;
  const { data, error } = await supabaseService
    .from("messages")
    .select(
      "id, org_id, contact_id, channel, status, provider_message_id, payload_json, created_at"
    )
    .eq("org_id", orgId)
    .order("created_at", { ascending: false });
  if (error) {
    return res
      .status(500)
      .json({ error: { code: "server_error", message: "Failed to load messages" } });
  }
  return res.json({ data });
});

router.post(
  "/",
  requireAuth,
  validateBody(createSchema),
  requireOrgMember,
  async (req: AuthedRequest, res) => {
    const { data, error } = await supabaseService
      .from("messages")
      .insert({
        ...req.body,
        status: "queued"
      })
      .select(
        "id, org_id, contact_id, channel, status, provider_message_id, payload_json, created_at"
      )
      .limit(1);
    if (error || !data || data.length === 0) {
      return res
        .status(500)
        .json({ error: { code: "server_error", message: "Failed to create message" } });
    }
    return res.status(201).json({ data: data[0] });
  }
);

export default router;
