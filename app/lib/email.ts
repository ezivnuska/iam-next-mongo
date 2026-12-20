import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

function emailBaseUrl() {
  return process.env.EMAIL_BASE_URL || process.env.NEXTAUTH_URL || 'https://iameric.me';
}


export async function sendVerificationCodeEmail(email: string, code: string, username: string) {
  const safeUsername = escapeHtml(username);
  const safeCode = escapeHtml(code);
  const { error } = await resend.emails.send({
    from: process.env.EMAIL_FROM!,
    to: email,
    subject: "Your verification code",
    html: `
      <p>Hi ${safeUsername},</p>
      <p>Your verification code is:</p>
      <p style="font-size: 2.5em; font-family: monospace; letter-spacing: 0.3em; font-weight: bold;">${safeCode}</p>
      <p>Enter this 6-digit code to complete your registration. It expires in 10 minutes.</p>
      <p>If you didn't create an account, you can ignore this email.</p>
    `,
  });
  if (error) throw new Error(error.message);
}

export async function sendPasswordResetEmail(email: string, token: string, username: string) {
  const url = new URL('/reset-password', emailBaseUrl());
  url.searchParams.set('token', token);
  const resetUrl = url.toString();
  const safeUsername = escapeHtml(username);
  const { error } = await resend.emails.send({
    from: process.env.EMAIL_FROM!,
    to: email,
    subject: 'Reset your password',
    html: `
      <p>Hi ${safeUsername},</p>
      <p>We received a request to reset your password. Click the link below to choose a new one:</p>
      <p><a href="${resetUrl}">Reset your password</a></p>
      <p>This link expires in 1 hour. If you didn't request a password reset, you can ignore this email.</p>
    `,
  });
  if (error) throw new Error(error.message);
}

export async function sendInvitationEmail(to: string, inviterUsername: string, inviteToken: string) {
  const url = new URL('/signup', emailBaseUrl());
  url.searchParams.set('invite', inviteToken);
  url.searchParams.set('email', to);
  const signupUrl = url.toString();
  const safeUsername = escapeHtml(inviterUsername);
  const { error } = await resend.emails.send({
    from: process.env.EMAIL_FROM!,
    to,
    subject: `An invitation from ${inviterUsername}`,
    html: `
      <p>${safeUsername} has vouched for your character, giving you priority access to this exclusive platform.</p>
      <p><a href="${signupUrl}">Create your account</a></p>
    `,
  });
  if (error) throw new Error(error.message);
}
