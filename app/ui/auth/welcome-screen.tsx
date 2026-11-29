'use client';

import { useActionState, useState, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { Screen, Button } from '@iam/ui';
import { AtSymbolIcon, KeyIcon, ExclamationCircleIcon } from '@heroicons/react/24/outline';
import { authenticate } from '@/app/lib/actions/authenticate';

export default function WelcomeScreen() {
    const searchParams = useSearchParams();
    const callbackUrl = searchParams.get('callbackUrl') || '/';
    const emailRef = useRef<HTMLInputElement>(null);
    const [resendStatus, setResendStatus] = useState<'idle' | 'sending' | 'sent'>('idle');

    const [errorMessage, formAction, isPending] = useActionState<string | undefined, FormData>(
        async (_prev, formData) => {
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

    const inputClass = 'peer block w-full rounded-md border border-white/40 bg-transparent text-white py-[9px] pl-10 text-sm outline-2 placeholder:text-white/40';
    const iconClass = 'pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-white/40 peer-focus:text-white';
    const labelClass = 'mb-2 mt-3 block text-s font-medium text-white';

    return (
        <Screen>
            <div className='flex flex-col flex-1 bg-black px-4 py-6'>
                <form action={formAction} className='flex flex-col gap-1'>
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

                    <div className='flex flex-col gap-3 mt-4'>
                        <Button
                            type='submit'
                            aria-disabled={isPending}
                            className='w-full bg-white text-gray-900 hover:bg-gray-100 active:bg-gray-200'
                        >
                            Sign in
                        </Button>
                        {displayError && (
                            <div className='space-y-1'>
                                <div className='flex items-start gap-1'>
                                    <ExclamationCircleIcon className='h-4 w-4 text-red-400 mt-0.5 shrink-0' />
                                    <p className='text-xs text-red-400'>{displayError}</p>
                                </div>
                                {isVerifyError && (
                                    <div className='text-xs text-white/60'>
                                        {resendStatus === 'sent' ? (
                                            <span>Verification email sent.</span>
                                        ) : (
                                            <button
                                                type='button'
                                                onClick={handleResend}
                                                disabled={resendStatus === 'sending'}
                                                className='text-blue-300 underline disabled:opacity-50'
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
            </div>
        </Screen>
    );
}
