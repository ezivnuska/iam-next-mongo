'use client';

import { useState, useEffect } from 'react';
import { ExclamationCircleIcon } from '@heroicons/react/24/outline';
import { Button, ubuntu } from '@iam/ui';
import { verifyCode } from '@/app/lib/actions/verify-code';

interface VerificationCodeFormProps {
  email: string;
  autoSend?: boolean; // triggers an immediate resend on mount (sign-in path)
}

export default function VerificationCodeForm({ email, autoSend = false }: VerificationCodeFormProps) {
  const [code, setCode] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [resendStatus, setResendStatus] = useState<'idle' | 'sending' | 'sent'>('idle');

  useEffect(() => {
    if (autoSend) handleResend();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleResend() {
    if (resendStatus === 'sending') return;
    setResendStatus('sending');
    setError(undefined);
    try {
      const res = await fetch('/api/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      setResendStatus(res.ok ? 'sent' : 'idle');
      if (!res.ok) setError('Failed to send code. Try again.');
    } catch {
      setResendStatus('idle');
      setError('Failed to send code. Try again.');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || isPending) return;
    setIsPending(true);
    setError(undefined);
    const result = await verifyCode(email, code);
    // If verifyCode redirects, we never reach here
    setIsPending(false);
    if (result?.error) setError(result.error);
  }

  const inputClass = 'block w-full rounded-md border border-white/40 bg-transparent text-white py-[9px] px-3 text-sm outline-2 placeholder:text-white/40 tracking-widest font-mono uppercase';

  return (
    <div className='flex flex-col flex-1 bg-black px-4 py-6'>
      <h1 className={`${ubuntu.className} mb-2 text-2xl text-white`}>Check your email</h1>
      <p className='text-sm text-white/70 mb-6'>
        We sent an 8-character code to <span className='text-white'>{email}</span>.
      </p>

      <form onSubmit={handleSubmit} className='flex flex-col gap-4'>
        <div>
          <label htmlFor='code' className='block text-sm font-medium text-white mb-1.5'>
            Verification code
          </label>
          <input
            id='code'
            type='text'
            value={code}
            onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            maxLength={8}
            placeholder='XXXXXXXX'
            autoFocus
            autoComplete='one-time-code'
            className={inputClass}
          />
        </div>

        <div className='flex flex-col gap-3 mt-2'>
          <Button
            type='submit'
            aria-disabled={isPending || code.length < 8}
            className='w-full bg-white text-gray-900 hover:bg-gray-100 active:bg-gray-200'
          >
            {isPending ? 'Verifying…' : 'Verify'}
          </Button>

          {error && (
            <div className='flex items-start gap-1'>
              <ExclamationCircleIcon className='h-4 w-4 text-red-400 mt-0.5 shrink-0' />
              <p className='text-xs text-red-400'>{error}</p>
            </div>
          )}

          <div className='text-xs text-white/60'>
            {resendStatus === 'sent' ? (
              <span>Code sent. Check your inbox.</span>
            ) : (
              <button
                type='button'
                onClick={handleResend}
                disabled={resendStatus === 'sending'}
                className='text-white/60 hover:text-white underline disabled:opacity-50 cursor-pointer'
              >
                {resendStatus === 'sending' ? 'Sending…' : 'Resend code'}
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
