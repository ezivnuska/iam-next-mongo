'use client';

import { Button, AtSymbolIcon, ExclamationCircleIcon } from '@iam/ui';
import { useActionState } from 'react';
import { forgotPassword, type ForgotPasswordResult } from '@/app/lib/actions/forgot-password';
import Link from 'next/link';

export default function ForgotPasswordForm() {
  const [result, formAction, isPending] = useActionState<ForgotPasswordResult | undefined, FormData>(
    async (_prev, formData) => forgotPassword(formData),
    undefined
  );

  if (result && 'success' in result) {
    return (
      <div className='rounded-lg bg-gray-50 px-6 py-8 text-center space-y-3'>
        <p className='text-sm text-gray-700'>
          If that email address is registered, we&apos;ve sent a password reset link. Check your inbox.
        </p>
        <Link href='/signin' className='text-sm text-blue-600 underline'>
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className='flex flex-col rounded-lg bg-gray-50 px-4 py-2'>
      <label className='font-medium text-gray-900 text-s mb-2 mt-3 block' htmlFor='email'>
        Email
      </label>
      <div className='relative'>
        <input
          id='email'
          name='email'
          type='email'
          placeholder='Enter your email address'
          required
          className='peer block w-full rounded-md border border-gray-200 bg-white text-gray-900 py-[9px] pl-10 text-sm outline-2 placeholder:text-gray-500'
        />
        <AtSymbolIcon className='pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-gray-500 peer-focus:text-gray-900' />
      </div>

      <div className='flex flex-col gap-2 mt-4'>
        <Button type='submit' className='w-full' aria-disabled={isPending}>
          Send reset link
        </Button>
        <Link
          href='/signin'
          className='text-center text-sm text-gray-400 hover:text-gray-600 transition-colors'
        >
          Back to sign in
        </Link>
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
