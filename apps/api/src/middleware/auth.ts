import type { NextFunction, Response } from "express";

import { supabaseAuth, supabaseService } from "../config/supabase";
import type { AuthedRequest } from "../types";

export async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) {
    return res.status(401).json({ error: { code: "unauthorized", message: "Missing token" } });
  }

  const { data, error } = await supabaseAuth.auth.getUser(token);
  if (error || !data.user) {
    return res.status(401).json({ error: { code: "unauthorized", message: "Invalid token" } });
  }

  req.user = { id: data.user.id, email: data.user.email ?? undefined };
  return next();
}

export async function requireOrgMember(req: AuthedRequest, res: Response, next: NextFunction) {
  const orgId = (req.params.orgId || req.body.org_id || req.query.org_id) as string;
  if (!orgId) {
    return res.status(400).json({ error: { code: "invalid_input", message: "Missing org_id" } });
  }

  const { data, error } = await supabaseService
    .from("organization_members")
    .select("role")
    .eq("org_id", orgId)
    .eq("user_id", req.user.id)
    .limit(1);

  if (error || !data || data.length === 0) {
    return res.status(403).json({ error: { code: "forbidden", message: "Not a member" } });
  }

  return next();
}

export async function requireOrgAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const orgId = (req.params.orgId || req.body.org_id || req.query.org_id) as string;
  if (!orgId) {
    return res.status(400).json({ error: { code: "invalid_input", message: "Missing org_id" } });
  }

  const { data, error } = await supabaseService
    .from("organization_members")
    .select("role")
    .eq("org_id", orgId)
    .eq("user_id", req.user.id)
    .limit(1);

  const role = data?.[0]?.role;
  if (error || !role || (role !== "owner" && role !== "admin")) {
    return res.status(403).json({ error: { code: "forbidden", message: "Admin required" } });
  }

  return next();
}
