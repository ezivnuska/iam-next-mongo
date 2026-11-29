'use client';

import { useActionState, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Screen, Button, ubuntu } from '@iam/ui';
import { AtSymbolIcon, KeyIcon, ExclamationCircleIcon, UserIcon } from '@heroicons/react/24/outline';
import { register, type RegisterResult } from '@/app/lib/actions/register';

interface SignupWelcomeScreenProps {
    inviteError?: string;
}

export default function SignupWelcomeScreen({ inviteError }: SignupWelcomeScreenProps) {
    const searchParams = useSearchParams();
    const callbackUrl = searchParams.get('callbackUrl') || '/';
    const inviteToken = searchParams.get('invite') || '';
    const inviteEmail = searchParams.get('email') || '';

    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [passwordError, setPasswordError] = useState<string | undefined>();

    const [state, formAction, isPending] = useActionState<RegisterResult, FormData>(
        async (_prev, formData) => {
            if (password !== confirmPassword) return { error: 'Passwords do not match' };
            return await register(formData);
        },
        undefined
    );

    useEffect(() => {
        if (confirmPassword && password !== confirmPassword) {
            setPasswordError('Passwords do not match');
        } else {
            setPasswordError(undefined);
        }
    }, [password, confirmPassword]);

    if (inviteError) {
        return (
            <div className='flex flex-1 flex-col items-center justify-center bg-black px-6'>
                <p className='text-sm text-red-400'>{inviteError}</p>
                <Link href='/signin' className='mt-3 inline-block text-sm text-white/50 hover:text-white/80 transition-colors'>
                    Return to sign in
                </Link>
            </div>
        );
    }

    const errorMessage = state && 'error' in state ? state.error : undefined;

    const inputClass = 'peer block w-full rounded-md border border-white/40 bg-transparent text-white py-[9px] pl-10 text-sm outline-2 placeholder:text-white/40';
    const inputDisabledClass = 'peer block w-full rounded-md border border-white/20 bg-white/5 text-white/40 py-[9px] pl-10 text-sm outline-2 placeholder:text-white/20 cursor-not-allowed';
    const iconClass = 'pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-white/40 peer-focus:text-white';
    const labelClass = 'mb-2 mt-3 block text-s font-medium text-white';

    if (state && 'success' in state) {
        return (
            <Screen>
                <div className='flex flex-col flex-1 bg-black px-4 py-6'>
                    <h1 className={`${ubuntu.className} mb-3 text-2xl text-white`}>Check your email</h1>
                    <p className='text-sm text-white/70'>
                        We sent a verification link to your email address. Click the link to activate your account, then sign in.
                    </p>
                    <p className='mt-3 text-xs text-white/40'>
                        The link expires in 24 hours. Check your spam folder if you don&apos;t see it.
                    </p>
                    <Link href='/signin' className='mt-4 text-sm text-white/50 hover:text-white/80 transition-colors'>
                        Back to sign in
                    </Link>
                </div>
            </Screen>
        );
    }

    return (
        <Screen>
            <div className='flex flex-col flex-1 bg-black px-4 py-6'>
                <form action={formAction} className='flex flex-col gap-1'>
                    <label className={labelClass} htmlFor='username'>Username</label>
                    <div className='relative'>
                        <input
                            id='username'
                            name='username'
                            type='text'
                            placeholder='Choose a username'
                            required
                            minLength={2}
                            maxLength={20}
                            autoFocus
                            className={inputClass}
                        />
                        <UserIcon className={iconClass} />
                    </div>

                    <label className={labelClass} htmlFor='email'>Email</label>
                    <div className='relative'>
                        <input
                            id='email'
                            name='email'
                            type='email'
                            placeholder='Enter your email address'
                            required
                            defaultValue={inviteEmail}
                            disabled={!!inviteEmail}
                            className={!!inviteEmail ? inputDisabledClass : inputClass}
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
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className={inputClass}
                        />
                        <KeyIcon className={iconClass} />
                    </div>

                    <label className={labelClass} htmlFor='confirmPassword'>Confirm Password</label>
                    <div className='relative'>
                        <input
                            id='confirmPassword'
                            name='confirmPassword'
                            type='password'
                            placeholder='Confirm password'
                            required
                            minLength={6}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            className={inputClass}
                        />
                        <KeyIcon className={iconClass} />
                    </div>

                    <input type='hidden' name='redirectTo' value={callbackUrl} />
                    {inviteToken && <input type='hidden' name='inviteToken' value={inviteToken} />}
                    {inviteEmail && <input type='hidden' name='email' value={inviteEmail} />}

                    <div className='flex flex-col gap-3 mt-4'>
                        <Button
                            type='submit'
                            aria-disabled={isPending || !!passwordError}
                            className='w-full bg-white text-gray-900 hover:bg-gray-100 active:bg-gray-200'
                        >
                            Sign up
                        </Button>
                        {passwordError && (
                            <div className='flex items-start gap-1'>
                                <ExclamationCircleIcon className='h-4 w-4 text-red-400 mt-0.5 shrink-0' />
                                <p className='text-xs text-red-400'>{passwordError}</p>
                            </div>
                        )}
                        {errorMessage && (
                            <div className='flex items-start gap-1'>
                                <ExclamationCircleIcon className='h-4 w-4 text-red-400 mt-0.5 shrink-0' />
                                <p className='text-xs text-red-400'>{errorMessage}</p>
                            </div>
                        )}
                    </div>
                </form>
            </div>
        </Screen>
    );
}
