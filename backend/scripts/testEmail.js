import 'dotenv/config';
import { sendTestEmail } from '../utils/email.js';

const to = process.argv[2];
if (!to) {
  console.log('Usage: node scripts/testEmail.js you@example.com');
  process.exit(1);
}
try {
  await sendTestEmail(to);
  console.log(process.env.SMTP_HOST ? `Test email sent to ${to}. Check the inbox (and spam).` : 'SMTP_HOST is empty, so the email was only printed above.');
} catch (err) {
  console.log('Could not send:', err.message);
  process.exitCode = 1;
}