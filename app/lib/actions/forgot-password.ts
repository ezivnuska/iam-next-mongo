'use server';

import { randomBytes } from 'crypto';
import { headers } from 'next/headers';
import { connectToDatabase } from '@/app/lib/mongoose';
import UserModel from '@/app/lib/models/user';
import { sendPasswordResetEmail } from '@/app/lib/email';
import { checkForgotPasswordRateLimit, getIp } from '@/app/lib/utils/rate-limit';

export type ForgotPasswordResult = { error: string } | { success: true };

export async function forgotPassword(formData: FormData): Promise<ForgotPasswordResult> {
  try {
    const h = await headers();
    const ip = getIp(new Request('http://x', { headers: h }));
    if (!checkForgotPasswordRateLimit(ip)) {
      return { error: 'Too many requests. Please try again later.' };
    }

    const email = formData.get('email')?.toString().trim().toLowerCase();
    if (!email) return { error: 'Email is required.' };

    await connectToDatabase();

    const user = await UserModel.findOne({ email }).select('username resetPasswordToken resetPasswordExpires');

    // Always return success to prevent email enumeration.
    if (!user) return { success: true };

    const token = randomBytes(32).toString('hex');
    user.resetPasswordToken = token;
    user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save();

    try {
      await sendPasswordResetEmail(email, token, user.username);
    } catch (err) {
      console.error('Password reset email failed:', err);
    }

    return { success: true };
  } catch (err) {
    console.error('Forgot password error:', err);
    return { error: 'Something went wrong. Please try again later.' };
  }
}
