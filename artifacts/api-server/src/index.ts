import app from "./app";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, () => {
  console.log(`Server started successfully — listening on port ${port}`);
  console.log(`Twilio SID exists: ${!!process.env.TWILIO_ACCOUNT_SID}`);
  console.log(`Twilio Token exists: ${!!process.env.TWILIO_AUTH_TOKEN}`);
  console.log(`Twilio Phone exists: ${!!process.env.TWILIO_PHONE_NUMBER}`);
  const allSet = !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER);
  console.log(`Twilio configured: ${allSet ? "YES" : "NO"}`);
});
