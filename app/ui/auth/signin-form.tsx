// app/ui/auth/signin-form.tsx

'use client';

import { Button, useHorizontalLayout, AtSymbolIcon, KeyIcon, ExclamationCircleIcon } from '@iam/ui';
import { useActionState, useState, useRef } from 'react';
import { authenticate } from '@/app/lib/actions/authenticate';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';

interface SigninFormProps {
  callbackUrl?: string;
  dark?: boolean;
  onCancel?: () => void;
}

export default function SigninForm({ callbackUrl: propCallbackUrl, dark = false, onCancel }: SigninFormProps = {}) {
  const searchParams = useSearchParams();
  const callbackUrl = propCallbackUrl || searchParams.get('callbackUrl') || '/';
  const emailRef = useRef<HTMLInputElement>(null);
  const [resendStatus, setResendStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const isLandscape = useHorizontalLayout() === true;

  const [errorMessage, formAction, isPending] = useActionState<string | undefined, FormData>(
    async (_prevState, formData) => {
      setResendStatus('idle');
      return await authenticate(formData);
    },
    undefined
  );

  const isVerifyError = !!errorMessage?.startsWith('verify:');
  const displayError = isVerifyError ? errorMessage!.slice(7) : errorMessage;

  async function handleResend() {
    const email = emailRef.current?.value;
    if (!email) return;
    setResendStatus('sending');
    try {
      const res = await fetch('/api/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      setResendStatus(res.ok ? 'sent' : 'idle');
    } catch {
      setResendStatus('idle');
    }
  }

  const labelClass = dark
    ? `font-medium text-white text-s ${isLandscape ? '' : 'mb-2 mt-3 block'}`
    : `font-medium text-gray-900 text-s ${isLandscape ? '' : 'mb-2 mt-3 block'}`;

  const inputClass = dark
    ? 'peer block w-full rounded-md border border-white/40 bg-transparent text-white py-[9px] pl-10 text-sm outline-2 placeholder:text-white/40'
    : 'peer block w-full rounded-md border border-gray-200 bg-white text-gray-900 py-[9px] pl-10 text-sm outline-2 placeholder:text-gray-500';

  const iconClass = dark
    ? 'pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-white/40 peer-focus:text-white'
    : 'pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-gray-500 peer-focus:text-gray-900';

  const formClass = isLandscape
    ? `grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-4 ${dark ? '' : 'rounded-lg bg-gray-50 px-4 py-2'}`
    : `flex flex-col flex-1 ${dark ? '' : 'rounded-lg bg-gray-50 px-4 py-2'}`;

  const colSpan2 = isLandscape ? 'col-start-2' : '';

  return (
    <form action={formAction} className={formClass}>
      <label className={labelClass} htmlFor='email'>Email</label>
      <div className='relative'>
        <input
          ref={emailRef}
          id='email'
          name='email'
          type='email'
          placeholder='Enter your email address'
          required
          className={inputClass}
        />
        <AtSymbolIcon className={iconClass} />
      </div>

      <label className={labelClass} htmlFor='password'>Password</label>
      <div className='relative'>
        <input
          id='password'
          name='password'
          type='password'
          placeholder='Enter password'
          required
          minLength={6}
          className={inputClass}
        />
        <KeyIcon className={iconClass} />
      </div>

      <input type='hidden' name='redirectTo' value={callbackUrl} />

      <div className={`flex justify-end mt-1 ${colSpan2}`}>
        <Link
          href='/forgot-password'
          className={`text-xs underline ${dark ? 'text-white/50 hover:text-white/80' : 'text-gray-400 hover:text-gray-600'} transition-colors`}
        >
          Forgot password?
        </Link>
      </div>

      <div className={`flex flex-col gap-2 mt-4 ${colSpan2}`}>
        <div className='flex flex-row gap-2'>
          {onCancel && (
            <button
              type='button'
              onClick={onCancel}
              className={`flex-1 text-sm transition-colors cursor-pointer ${dark ? 'text-white/40 hover:text-white/70' : 'text-gray-400 hover:text-gray-600'}`}
            >
              Cancel
            </button>
          )}
          <Button
            type='submit'
            className={`flex-1 ${dark ? 'bg-white text-gray-900 hover:bg-gray-100 active:bg-gray-200' : ''}`}
            aria-disabled={isPending}
          >
            Sign in
          </Button>
        </div>

        {displayError && (
          <div className='space-y-1 mt-1'>
            <div className='flex items-start gap-1'>
              <ExclamationCircleIcon className='h-4 w-4 text-red-400 mt-0.5 shrink-0' />
              <p className='text-xs text-red-400'>{displayError}</p>
            </div>
            {isVerifyError && (
              <div className={`text-xs ${dark ? 'text-white/60' : 'text-gray-500'}`}>
                {resendStatus === 'sent' ? (
                  <span>Verification email sent. Check your inbox.</span>
                ) : (
                  <button
                    type='button'
                    onClick={handleResend}
                    disabled={resendStatus === 'sending'}
                    className={dark ? 'text-blue-300 underline disabled:opacity-50' : 'text-blue-600 underline disabled:opacity-50'}
                  >
                    {resendStatus === 'sending' ? 'Sending...' : 'Resend verification email'}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </form>
  );
}
