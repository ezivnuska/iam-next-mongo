'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { ExclamationCircleIcon } from '@heroicons/react/24/outline';
import { Button, ubuntu } from '@iam/ui';
import { verifyCode } from '@/app/lib/actions/verify-code';

const CODE_LENGTH = 6;

interface VerificationCodeFormProps {
  email: string;
  autoSend?: boolean;
}

export default function VerificationCodeForm({ email, autoSend = false }: VerificationCodeFormProps) {
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''));
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [resendStatus, setResendStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (autoSend) handleResend();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = useCallback(async (code: string) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setIsPending(true);
    setError(undefined);
    const result = await verifyCode(email, code);
    setIsPending(false);
    submittingRef.current = false;
    if (result?.error) setError(result.error);
  }, [email]);

  const updateDigit = useCallback((index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    setDigits(prev => {
      const next = [...prev];
      next[index] = digit;
      if (digit && index < CODE_LENGTH - 1) {
        setTimeout(() => inputRefs.current[index + 1]?.focus(), 0);
      }
      const code = next.join('');
      if (code.length === CODE_LENGTH && !next.includes('')) {
        submit(code);
      }
      return next;
    });
  }, [submit]);

  const handleKeyDown = useCallback((index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }, [digits]);

  const handlePaste = useCallback((e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, CODE_LENGTH);
    if (!pasted) return;
    const next = Array(CODE_LENGTH).fill('');
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    setDigits(next);
    const focusIndex = Math.min(pasted.length, CODE_LENGTH - 1);
    setTimeout(() => inputRefs.current[focusIndex]?.focus(), 0);
    if (pasted.length === CODE_LENGTH) {
      submit(pasted);
    }
  }, [submit]);

  async function handleResend() {
    if (resendStatus === 'sending') return;
    setResendStatus('sending');
    setError(undefined);
    setDigits(Array(CODE_LENGTH).fill(''));
    setTimeout(() => inputRefs.current[0]?.focus(), 0);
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

  return (
    <div className='flex flex-col flex-1 bg-black px-4 py-6'>
      <h1 className={`${ubuntu.className} mb-2 text-2xl text-white`}>Check your email</h1>
      <p className='text-sm text-white/70 mb-6'>
        We sent a 6-digit code to <span className='text-white'>{email}</span>.
      </p>

      <div className='flex gap-2 mb-6' onPaste={handlePaste}>
        {digits.map((digit, i) => (
          <input
            key={i}
            ref={el => { inputRefs.current[i] = el; }}
            type='text'
            inputMode='numeric'
            maxLength={2}
            value={digit}
            onChange={e => updateDigit(i, e.target.value)}
            onKeyDown={e => handleKeyDown(i, e)}
            autoFocus={i === 0}
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            disabled={isPending}
            className='w-10 h-12 rounded-md border border-white/40 bg-transparent text-white text-center text-lg font-mono outline-2 disabled:opacity-50 focus:border-white focus:outline-none'
          />
        ))}
      </div>

      {error && (
        <div className='flex items-start gap-1 mb-4'>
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
            disabled={resendStatus === 'sending' || isPending}
            className='text-white/60 hover:text-white underline disabled:opacity-50 cursor-pointer'
          >
            {resendStatus === 'sending' ? 'Sending…' : 'Resend code'}
          </button>
        )}
      </div>
    </div>
  );
}
