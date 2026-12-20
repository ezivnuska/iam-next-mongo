// app/ui/auth/auth-modal.tsx
"use client";

import { Suspense } from 'react';
import { Modal, useHorizontalLayout } from '@iam/ui';
import SigninForm from './signin-form';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  callbackUrl?: string;
}

export default function AuthModal({ isOpen, onClose, callbackUrl = '/' }: AuthModalProps) {
  const isLandscape = useHorizontalLayout() === true;
  return (
    <Modal isOpen={isOpen} onClose={onClose} className='bg-black/80' contentClassName={`relative w-full ${isLandscape ? 'max-w-md' : 'max-w-[375px]'}`}>
      <Suspense fallback={null}>
        <SigninForm callbackUrl={callbackUrl} onCancel={onClose} dark={true} />
      </Suspense>
    </Modal>
  );
}
