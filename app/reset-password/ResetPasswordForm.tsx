'use client';

import { Button, IconInput, KeyIcon, ExclamationCircleIcon } from '@iam/ui';
import { useActionState } from 'react';
import { resetPassword, type ResetPasswordResult } from '@/app/lib/actions/reset-password';
import Link from 'next/link';

export default function ResetPasswordForm({ token }: { token: string }) {
  const [result, formAction, isPending] = useActionState<ResetPasswordResult | undefined, FormData>(
    async (_prev, formData) => resetPassword(formData),
    undefined
  );

  if (result && 'success' in result) {
    return (
      <div className='rounded-lg bg-gray-50 px-6 py-8 text-center space-y-3'>
        <p className='text-sm text-gray-700'>Your password has been reset successfully.</p>
        <Link href='/signin' className='text-sm text-blue-600 underline'>
          Sign in with your new password
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className='flex flex-col rounded-lg bg-gray-50 px-4 py-2'>
      <input type='hidden' name='token' value={token} />

      <label className='font-medium text-gray-900 text-s mb-2 mt-3 block' htmlFor='password'>
        New password
      </label>
      <IconInput id='password' name='password' type='password' placeholder='At least 8 characters' required minLength={8} variant='light' icon={<KeyIcon />} />

      <label className='font-medium text-gray-900 text-s mb-2 mt-3 block' htmlFor='confirm'>
        Confirm new password
      </label>
      <IconInput id='confirm' name='confirm' type='password' placeholder='Repeat your new password' required minLength={8} variant='light' icon={<KeyIcon />} />

      <div className='flex flex-col gap-2 mt-4'>
        <Button type='submit' className='w-full' aria-disabled={isPending}>
          Reset password
        </Button>
      </div>

      {result && 'error' in result && (
        <div className='flex items-start gap-1 mt-3'>
          <ExclamationCircleIcon className='h-4 w-4 text-red-400 mt-0.5 shrink-0' />
          <p className='text-xs text-red-400'>{result.error}</p>
        </div>
      )}
    </form>
  );
}
