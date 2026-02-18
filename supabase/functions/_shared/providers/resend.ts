import { ProviderError, mapProviderStatus } from "./errors.ts";

type ResendConfig = {
  apiKey: string;
  from: string;
  testMode?: boolean;
};

export async function sendEmailResend(
  to: string,
  subject: string,
  html: string,
  config: ResendConfig
): Promise<string> {
  if (config.testMode) {
    return `test_${crypto.randomUUID()}`;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ from: config.from, to, subject, html })
  });

  if (!res.ok) {
    const { status, code } = mapProviderStatus(res.status);
    throw new ProviderError(status, code, "Resend provider failure");
  }

  const data = await res.json();
  return data.id ?? `resend_${crypto.randomUUID()}`;
}
