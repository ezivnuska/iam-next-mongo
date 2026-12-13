'use server';

import { connectToDatabase } from '@/app/lib/mongoose';
import { requireAuth } from '@/app/lib/utils/auth';
import UserModel from '@/app/lib/models/user';

export async function setDriverAvailability(
  available: boolean,
): Promise<{ available: boolean } | { error: string }> {
  try {
    const user = await requireAuth();
    if (user.role !== 'driver' && user.role !== 'admin')
      return { error: 'Only drivers can toggle availability.' };
    await connectToDatabase();
    await UserModel.findByIdAndUpdate(user.id, { available });
    return { available };
  } catch (err: any) {
    if (err?.name === 'UnauthorizedError') return { error: 'Not signed in.' };
    console.error('[setDriverAvailability]', err);
    return { error: 'Failed to update availability.' };
  }
}
