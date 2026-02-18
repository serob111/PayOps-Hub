import { Router } from "express";
import { z } from "zod";

import { supabaseService } from "../config/supabase";
import { requireAuth, requireOrgMember } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import type { AuthedRequest } from "../types";

const router = Router();

const createOrgSchema = z.object({
  name: z.string().min(1)
});

router.get("/", requireAuth, async (req: AuthedRequest, res) => {
  const { data, error } = await supabaseService
    .from("organization_members")
    .select("org_id, organizations ( id, name, owner_id, created_at )")
    .eq("user_id", req.user.id);

  if (error) {
    return res.status(500).json({ error: { code: "server_error", message: "Failed to load orgs" } });
  }

  const orgs = (data ?? []).map((row) => row.organizations);
  return res.json({ data: orgs });
});

router.post("/", requireAuth, validateBody(createOrgSchema), async (req: AuthedRequest, res) => {
  const { name } = req.body;
  const { data: orgRows, error: orgError } = await supabaseService
    .from("organizations")
    .insert({ name, owner_id: req.user.id })
    .select("id, name, owner_id, created_at")
    .limit(1);

  if (orgError || !orgRows || orgRows.length === 0) {
    return res
      .status(500)
      .json({ error: { code: "server_error", message: "Failed to create org" } });
  }

  const org = orgRows[0];
  await supabaseService.from("organization_members").insert({
    org_id: org.id,
    user_id: req.user.id,
    role: "owner"
  });

  return res.status(201).json({ data: org });
});

router.get("/:orgId", requireAuth, requireOrgMember, async (req: AuthedRequest, res) => {
  const orgId = req.params.orgId;
  const { data, error } = await supabaseService
    .from("organizations")
    .select("id, name, owner_id, created_at")
    .eq("id", orgId)
    .limit(1);
  if (error || !data || data.length === 0) {
    return res.status(404).json({ error: { code: "not_found", message: "Org not found" } });
  }
  return res.json({ data: data[0] });
});

export default router;
