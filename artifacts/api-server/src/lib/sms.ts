export function smsEnabled(): boolean {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;
  return Boolean(sid && token && from);
}

export function toE164(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  if (phone.startsWith("+")) return phone;
  return `+${digits}`;
}

export async function sendSms(to: string, body: string): Promise<void> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;

  if (!sid || !token || !from) {
    console.log("[SMS] NOT SENT — Twilio not configured (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, or TWILIO_PHONE_NUMBER missing)");
    return;
  }

  const normalized = toE164(to);
  console.log(`[SMS] Attempting to send SMS to: ${normalized}`);

  const encoded = Buffer.from(`${sid}:${token}`).toString("base64");
  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${encoded}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: normalized, From: from, Body: body }).toString(),
    }
  );

  if (!res.ok) {
    const text = await res.text();
    console.error(`[SMS] Twilio SMS error (${res.status}) sending to ${normalized}:`, text);
    throw new Error(`SMS failed: ${res.status}`);
  } else {
    console.log(`[SMS] SMS sent successfully to ${normalized}`);
  }
}
