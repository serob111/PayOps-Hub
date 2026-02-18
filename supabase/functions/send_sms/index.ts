import { createServiceClient, createUserClient } from "../_shared/clients.ts";
import { jsonError } from "../_shared/errors.ts";
import { decrypt } from "../_shared/encryption.ts";
import { logSafe } from "../_shared/logger.ts";
import { sendSmsTwilio } from "../_shared/providers/twilio.ts";
import { ProviderError } from "../_shared/providers/errors.ts";
import { sendSmsSchema } from "../_shared/validation.ts";

Deno.serve(async (req) => {
  try {
    const authHeader = req.headers.get("authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!token) {
      return jsonError(401, "unauthorized", "Missing bearer token");
    }

    const body = await req.json().catch(() => null);
    const parsed = sendSmsSchema.safeParse(body);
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

    const { org_id, contact_id, to, body: text } = parsed.data;
    const { data: membership, error: memberError } = await userClient
      .from("organization_members")
      .select("role")
      .eq("org_id", org_id)
      .limit(1);
    if (memberError || !membership || membership.length === 0) {
      return jsonError(403, "forbidden", "Not a member of this org");
    }

    const serviceClient = createServiceClient();
    const { data: secretRows, error: secretError } = await serviceClient
      .from("secrets")
      .select("encrypted_value")
      .eq("org_id", org_id)
      .eq("type", "twilio")
      .order("created_at", { ascending: false })
      .limit(1);
    if (secretError || !secretRows || secretRows.length === 0) {
      return jsonError(400, "missing_secret", "Twilio secret not configured");
    }

    const encryptionKey = Deno.env.get("ENCRYPTION_KEY_BASE64") ?? "";
    if (!encryptionKey) {
      return jsonError(500, "server_error", "Missing ENCRYPTION_KEY_BASE64");
    }

    const decrypted = await decrypt(secretRows[0].encrypted_value, encryptionKey);
    const config = JSON.parse(decrypted) as {
      account_sid: string;
      auth_token: string;
      from: string;
    };

    const testMode = (Deno.env.get("TWILIO_TEST_MODE") ?? "false") === "true";
    let providerMessageId = "";
    try {
      providerMessageId = await sendSmsTwilio(to, text, {
        accountSid: config.account_sid,
        authToken: config.auth_token,
        from: config.from,
        testMode
      });
    } catch (err) {
      const error = err as Error;
      if (err instanceof ProviderError) {
        await userClient.from("messages").insert({
          org_id,
          contact_id,
          channel: "sms",
          status: "failed",
          payload_json: { to, body: text }
        });
        logSafe("sms_failed", { org_id, contact_id, code: err.code });
        return jsonError(err.status, err.code, error.message);
      }
      throw error;
    }

    await userClient.from("messages").insert({
      org_id,
      contact_id,
      channel: "sms",
      status: "sent",
      provider_message_id: providerMessageId,
      payload_json: { to, body: text }
    });

    return new Response(
      JSON.stringify({
        data: {
          provider_message_id: providerMessageId,
          status: "sent"
        }
      }),
      { headers: { "content-type": "application/json" } }
    );
  } catch (err) {
    logSafe("send_sms_error", { message: (err as Error).message });
    return jsonError(500, "server_error", "Unexpected error");
  }
});
