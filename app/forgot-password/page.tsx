import { Suspense } from 'react';
import ForgotPasswordForm from './ForgotPasswordForm';

export const metadata = { title: 'Forgot Password' };

export default function ForgotPasswordPage() {
  return (
    <main className='flex items-center justify-center wide:h-screen'>
      <div className='relative mx-auto flex w-full max-w-[400px] flex-col space-y-2.5 p-4 wide:-mt-32'>
        <div className='flex h-20 w-full items-end rounded-lg bg-blue-500 p-3 wide:h-36'>
          <div className='w-32 text-white wide:w-36'>
            <h1 className='text-[32px] font-bold'>iameric</h1>
          </div>
        </div>
        <div className='flex flex-col gap-2'>
          <h2 className='text-lg font-semibold text-gray-900 px-1'>Forgot your password?</h2>
          <p className='text-sm text-gray-500 px-1'>
            Enter your email and we&apos;ll send you a reset link.
          </p>
          <Suspense>
            <ForgotPasswordForm />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
