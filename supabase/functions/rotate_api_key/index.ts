import { createUserClient } from "../_shared/clients.ts";
import { jsonError } from "../_shared/errors.ts";
import { logSafe } from "../_shared/logger.ts";
import { rotateApiKeySchema } from "../_shared/validation.ts";

function generateApiKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `pk_live_${hex}`;
}

async function hashApiKey(apiKey: string): Promise<string> {
  const data = new TextEncoder().encode(apiKey);
  const hash = await crypto.subtle.digest("SHA-256", data);
  const bytes = new Uint8Array(hash);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (req) => {
  try {
    const authHeader = req.headers.get("authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!token) {
      return jsonError(401, "unauthorized", "Missing bearer token");
    }

    const body = await req.json().catch(() => null);
    const parsed = rotateApiKeySchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(400, "invalid_input", "Invalid request body", {
        issues: parsed.error.issues
      });
    }

    const userClient = createUserClient(token);
    const { data: userData, error: userError } = await userClient.auth.getUser(token);
    if (userError || !userData.user) {
      return jsonError(401, "unauthorized", "Invalid user token");
    }

    const { org_id, label } = parsed.data;
    const { data: membership, error: memberError } = await userClient
      .from("organization_members")
      .select("role")
      .eq("org_id", org_id)
      .limit(1);
    if (memberError || !membership || membership.length === 0) {
      return jsonError(403, "forbidden", "Not a member of this org");
    }
    const role = membership[0].role;
    if (role !== "owner" && role !== "admin") {
      return jsonError(403, "forbidden", "Admin role required");
    }

    const plaintext = generateApiKey();
    const keyHash = await hashApiKey(plaintext);

    const { error: insertError } = await userClient.from("api_keys").insert({
      org_id,
      key_hash: keyHash,
      label
    });
    if (insertError) {
      return jsonError(500, "server_error", "Failed to store API key");
    }

    return new Response(
      JSON.stringify({
        data: { api_key: plaintext }
      }),
      { headers: { "content-type": "application/json" } }
    );
  } catch (err) {
    logSafe("rotate_api_key_error", { message: (err as Error).message });
    return jsonError(500, "server_error", "Unexpected error");
  }
});
