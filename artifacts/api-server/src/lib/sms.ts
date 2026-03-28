const TWILIO_SID = process.env.TWILIO_ACCOUNT_SID;
const TWILIO_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const TWILIO_FROM = process.env.TWILIO_PHONE_NUMBER;

export function smsEnabled(): boolean {
  return Boolean(TWILIO_SID && TWILIO_TOKEN && TWILIO_FROM);
}

export function toE164(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  if (phone.startsWith("+")) return phone;
  return `+${digits}`;
}

export async function sendSms(to: string, body: string): Promise<void> {
  if (!smsEnabled()) {
    console.log("[SMS] Disabled — Twilio env vars not set");
    return;
  }

  const normalized = toE164(to);
  console.log(`[SMS] Sending to ${normalized}: "${body.substring(0, 60)}..."`);

  const encoded = Buffer.from(`${TWILIO_SID}:${TWILIO_TOKEN}`).toString("base64");
  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_SID}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${encoded}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: normalized, From: TWILIO_FROM!, Body: body }).toString(),
    }
  );
  if (!res.ok) {
    const text = await res.text();
    console.error(`[SMS] Twilio error ${res.status} sending to ${normalized}:`, text);
    throw new Error(`SMS failed: ${res.status}`);
  } else {
    console.log(`[SMS] Sent successfully to ${normalized}`);
  }
}
