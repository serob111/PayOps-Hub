import { beforeAll, describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL ?? "";
const anonKey = process.env.SUPABASE_ANON_KEY ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

const service = createClient(url, serviceKey);
const anon = createClient(url, anonKey);

let userAToken = "";
let userBToken = "";
let orgId = "";

describe("RLS policies", () => {
  beforeAll(async () => {
    if (!url || !anonKey || !serviceKey) {
      throw new Error("Missing Supabase env for tests");
    }

    const userA = await service.auth.admin.createUser({
      email: `usera_${Date.now()}@example.com`,
      password: "Password!123",
      email_confirm: true
    });
    const userB = await service.auth.admin.createUser({
      email: `userb_${Date.now()}@example.com`,
      password: "Password!123",
      email_confirm: true
    });

    const signInA = await anon.auth.signInWithPassword({
      email: userA.data.user?.email ?? "",
      password: "Password!123"
    });
    const signInB = await anon.auth.signInWithPassword({
      email: userB.data.user?.email ?? "",
      password: "Password!123"
    });

    userAToken = signInA.data.session?.access_token ?? "";
    userBToken = signInB.data.session?.access_token ?? "";

    const userClientA = createClient(url, anonKey, {
      global: { headers: { Authorization: `Bearer ${userAToken}` } }
    });

    const orgInsert = await userClientA
      .from("organizations")
      .insert({ name: "Test Org", owner_id: userA.data.user?.id })
      .select("id")
      .limit(1);
    orgId = orgInsert.data?.[0]?.id ?? "";

    await service.from("organization_members").insert({
      org_id: orgId,
      user_id: userA.data.user?.id,
      role: "owner"
    });
  });

  it("blocks non-members from org access", async () => {
    const userClientB = createClient(url, anonKey, {
      global: { headers: { Authorization: `Bearer ${userBToken}` } }
    });
    const { data } = await userClientB.from("organizations").select("id").eq("id", orgId);
    expect(data?.length ?? 0).toBe(0);
  });
});
