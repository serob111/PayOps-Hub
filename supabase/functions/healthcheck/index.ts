import { createServiceClient } from "../_shared/clients.ts";
import { decrypt, encrypt } from "../_shared/encryption.ts";
import { jsonError } from "../_shared/errors.ts";

Deno.serve(async () => {
  try {
    const serviceClient = createServiceClient();
    const { error } = await serviceClient.from("organizations").select("id").limit(1);
    if (error) {
      return jsonError(500, "db_error", "Database access failed");
    }

    const key = Deno.env.get("ENCRYPTION_KEY_BASE64") ?? "";
    if (!key) {
      return jsonError(500, "server_error", "Missing ENCRYPTION_KEY_BASE64");
    }
    const probe = "healthcheck";
    const enc = await encrypt(probe, key);
    const dec = await decrypt(enc, key);
    if (dec !== probe) {
      return jsonError(500, "crypto_error", "Encryption roundtrip failed");
    }

    return new Response(
      JSON.stringify({
        status: "ok",
        checks: {
          db: "ok",
          crypto: "ok"
        }
      }),
      { headers: { "content-type": "application/json" } }
    );
  } catch {
    return jsonError(500, "server_error", "Unexpected error");
  }
});
