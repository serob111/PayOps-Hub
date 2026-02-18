import { ProviderError, mapProviderStatus } from "./errors";

type TwilioConfig = {
  accountSid: string;
  authToken: string;
  from: string;
  testMode?: boolean;
};

export async function sendSMS(
  to: string,
  body: string,
  config: TwilioConfig
): Promise<string> {
  if (config.testMode) {
    return `test_${crypto.randomUUID()}`;
  }

  const url = `https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}/Messages.json`;
  const params = new URLSearchParams({ To: to, From: config.from, Body: body });
  const auth = Buffer.from(`${config.accountSid}:${config.authToken}`).toString("base64");
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: params.toString()
  });

  if (!res.ok) {
    const { status, code } = mapProviderStatus(res.status);
    throw new ProviderError(status, code, "Twilio provider failure");
  }

  const data = await res.json();
  return data.sid ?? `twilio_${crypto.randomUUID()}`;
}
