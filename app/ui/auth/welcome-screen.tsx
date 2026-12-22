'use client';

import { useActionState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Screen, Button, IconInput, AtSymbolIcon, KeyIcon, ExclamationCircleIcon } from '@iam/ui';
import { authenticate } from '@/app/lib/actions/authenticate';
import VerificationCodeForm from '@/app/ui/auth/verification-code-form';

export default function WelcomeScreen() {
    const searchParams = useSearchParams();
    const callbackUrl = searchParams.get('callbackUrl') || '/';

    const [errorMessage, formAction, isPending] = useActionState<string | undefined, FormData>(
        async (_prev, formData) => {
            return await authenticate(formData);
        },
        undefined
    );

    const isVerifyError = !!errorMessage?.startsWith('verify:');
    const verifyEmail = isVerifyError ? errorMessage!.slice(7) : '';
    const displayError = isVerifyError ? undefined : errorMessage;

    if (isVerifyError && verifyEmail) {
        return (
            <Screen>
                <VerificationCodeForm email={verifyEmail} autoSend />
            </Screen>
        );
    }

    const labelClass = 'mb-2 mt-3 block text-s font-medium text-white';

    return (
        <Screen>
            <div className='flex flex-col flex-1 bg-black px-4 py-6'>
                <form action={formAction} className='flex flex-col gap-1'>
                    <label className={labelClass} htmlFor='email'>Email</label>
                    <IconInput id='email' name='email' type='email' placeholder='Enter your email address' required icon={<AtSymbolIcon />} />

                    <label className={labelClass} htmlFor='password'>Password</label>
                    <IconInput id='password' name='password' type='password' placeholder='Enter password' required minLength={6} icon={<KeyIcon />} />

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
                            <div className='flex items-start gap-1'>
                                <ExclamationCircleIcon className='h-4 w-4 text-red-400 mt-0.5 shrink-0' />
                                <p className='text-xs text-red-400'>{displayError}</p>
                            </div>
                        )}
                    </div>
                </form>
            </div>
        </Screen>
    );
}
