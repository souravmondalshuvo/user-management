const { BREVO_API_KEY, MAIL_FROM, PORT = 3000 } = process.env;
const APP_URL = process.env.RENDER_EXTERNAL_URL ?? `http://localhost:${PORT}`;

export async function sendVerification({ name, email, verifyToken }) {
  const link = `${APP_URL}/verify/${verifyToken}`;
  if (!BREVO_API_KEY) return console.log(`Verification link for ${email}: ${link}`);

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': BREVO_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: { name: 'User Management', email: MAIL_FROM },
      to: [{ name, email }],
      subject: 'Confirm your e-mail',
      textContent: `Hello ${name},\n\nOpen this link to confirm your e-mail:\n${link}\n`,
    }),
  });
  if (!res.ok) throw new Error(`Brevo returned ${res.status}: ${await res.text()}`);
}
