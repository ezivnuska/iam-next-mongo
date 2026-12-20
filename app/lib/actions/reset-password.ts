'use server';

import bcrypt from 'bcrypt';
import { connectToDatabase } from '@/app/lib/mongoose';
import UserModel from '@/app/lib/models/user';

export type ResetPasswordResult = { error: string } | { success: true };

export async function resetPassword(formData: FormData): Promise<ResetPasswordResult> {
  try {
    const token = formData.get('token')?.toString().trim();
    const password = formData.get('password')?.toString();
    const confirm = formData.get('confirm')?.toString();

    if (!token) return { error: 'Invalid or missing reset token.' };
    if (!password) return { error: 'Password is required.' };
    if (password.length < 8) return { error: 'Password must be at least 8 characters.' };
    if (password !== confirm) return { error: 'Passwords do not match.' };

    await connectToDatabase();

    const user = await UserModel.findOne({
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: new Date() },
    }).select('password resetPasswordToken resetPasswordExpires');

    if (!user) return { error: 'This reset link is invalid or has expired.' };

    user.password = await bcrypt.hash(password, 10);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    return { success: true };
  } catch (err) {
    console.error('Reset password error:', err);
    return { error: 'Something went wrong. Please try again later.' };
  }
}
