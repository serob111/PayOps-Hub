import { Router } from "express";
import { z } from "zod";

import { supabaseService } from "../config/supabase";
import { requireAuth, requireOrgMember } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import type { AuthedRequest } from "../types";

const router = Router();

const createSchema = z.object({
  org_id: z.string().uuid(),
  name: z.string().min(1),
  phone_e164: z.string().min(8).optional(),
  email: z.string().email().optional()
});

const updateSchema = z.object({
  org_id: z.string().uuid(),
  name: z.string().min(1).optional(),
  phone_e164: z.string().min(8).optional(),
  email: z.string().email().optional()
});

router.get("/", requireAuth, requireOrgMember, async (req: AuthedRequest, res) => {
  const orgId = req.query.org_id as string;
  const { data, error } = await supabaseService
    .from("contacts")
    .select("id, org_id, name, phone_e164, email, created_at")
    .eq("org_id", orgId)
    .order("created_at", { ascending: false });
  if (error) {
    return res
      .status(500)
      .json({ error: { code: "server_error", message: "Failed to load contacts" } });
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
      .from("contacts")
      .insert(req.body)
      .select("id, org_id, name, phone_e164, email, created_at")
      .limit(1);
    if (error || !data || data.length === 0) {
      return res
        .status(500)
        .json({ error: { code: "server_error", message: "Failed to create contact" } });
    }
    return res.status(201).json({ data: data[0] });
  }
);

router.put(
  "/:id",
  requireAuth,
  validateBody(updateSchema),
  requireOrgMember,
  async (req: AuthedRequest, res) => {
    const contactId = req.params.id;
    const { data, error } = await supabaseService
      .from("contacts")
      .update(req.body)
      .eq("id", contactId)
      .eq("org_id", req.body.org_id)
      .select("id, org_id, name, phone_e164, email, created_at")
      .limit(1);
    if (error || !data || data.length === 0) {
      return res
        .status(500)
        .json({ error: { code: "server_error", message: "Failed to update contact" } });
    }
    return res.json({ data: data[0] });
  }
);

router.delete("/:id", requireAuth, requireOrgMember, async (req: AuthedRequest, res) => {
  const orgId = req.query.org_id as string;
  const contactId = req.params.id;
  const { error } = await supabaseService
    .from("contacts")
    .delete()
    .eq("id", contactId)
    .eq("org_id", orgId);
  if (error) {
    return res
      .status(500)
      .json({ error: { code: "server_error", message: "Failed to delete contact" } });
  }
  return res.status(204).send();
});

export default router;
