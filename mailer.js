import { Resend } from 'resend';

const { RESEND_API_KEY, MAIL_FROM, PORT = 3000 } = process.env;
const APP_URL = process.env.RENDER_EXTERNAL_URL ?? `http://localhost:${PORT}`;
const resend = RESEND_API_KEY && new Resend(RESEND_API_KEY);

export async function sendVerification({ name, email, verifyToken }) {
  const link = `${APP_URL}/verify/${verifyToken}`;
  if (!resend) return console.log(`Verification link for ${email}: ${link}`);

  const { error } = await resend.emails.send({
    from: `User Management <${MAIL_FROM}>`,
    to: email,
    subject: 'Confirm your e-mail',
    text: `Hello ${name},\n\nOpen this link to confirm your e-mail:\n${link}\n`,
  });
  if (error) throw new Error(`Resend: ${error.message}`);
}
