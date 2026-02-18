import crypto from "crypto";

export function generateApiKey(): string {
  const bytes = crypto.randomBytes(32);
  return `pk_live_${bytes.toString("hex")}`;
}

export function hashApiKey(apiKey: string): string {
  return crypto.createHash("sha256").update(apiKey, "utf8").digest("hex");
}
