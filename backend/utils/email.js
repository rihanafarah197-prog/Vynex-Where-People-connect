import nodemailer from 'nodemailer';

async function sendMail({ to, subject, text, html }) {
  // No SMTP settings? Print the email in the terminal instead (handy while developing).
  if (!process.env.SMTP_HOST) {
    console.log(`\n[VYNEX email preview]\nTo: ${to}\nSubject: ${subject}\n${text}\n`);
    return;
  }
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
  await transporter.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to, subject, text, html
  });
}

// A simple HTML email with a button. The plain-text version is kept for old mail apps.
function buttonEmail(intro, buttonLabel, link, footer) {
  return `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#1b2a2f">
    <h2 style="margin:0 0 12px">VYNEX</h2>
    <p>${intro}</p>
    <p><a href="${link}" style="display:inline-block;background:#4f46e5;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none">${buttonLabel}</a></p>
    <p style="font-size:13px;color:#5f6f73">${footer}</p>
    <p style="font-size:12px;color:#5f6f73">If the button doesn't work, copy this link into your browser:<br>${link}</p>
  </div>`;
}

export async function sendResetEmail(to, link) {
  await sendMail({
    to,
    subject: 'Reset your VYNEX password',
    text: `Use this secure link to reset your password. It expires in 30 minutes: ${link}`,
    html: buttonEmail('We received a request to reset your password.', 'Reset password', link,
      'This link expires in 30 minutes. If you did not ask for this, you can ignore this email.')
  });
}

export async function sendAccessInvite(to, link) {
  await sendMail({
    to,
    subject: 'Your VYNEX workspace access is approved',
    text: `Your VYNEX access request has been approved. Complete your account setup using this link (expires in 48 hours): ${link}`,
    html: buttonEmail('Good news: your VYNEX access request has been approved.', 'Set up my account', link,
      'This link expires in 48 hours and can be used once.')
  });
}

export async function sendTestEmail(to) {
  await sendMail({
    to,
    subject: 'VYNEX test email',
    text: 'If you can read this, your VYNEX email settings work.',
    html: '<p>If you can read this, your <b>VYNEX</b> email settings work.</p>'
  });
}