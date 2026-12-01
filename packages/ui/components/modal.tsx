'use client';

import { ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';

interface ModalProps {
    children: ReactNode;
    isOpen?: boolean;
    onClose: () => void;
    className?: string;
    contentClassName?: string;
    showCloseButton?: boolean;
    position?: 'fixed' | 'absolute';
}

export default function Modal({
    children,
    isOpen = true,
    onClose,
    className = 'bg-black/50',
    contentClassName = 'relative w-full max-w-md rounded-lg bg-gray-900 p-2 shadow-lg',
    position = 'fixed',
}: ModalProps) {
    useEffect(() => {
        if (!isOpen) return;
        const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('keydown', handleKey);
        return () => document.removeEventListener('keydown', handleKey);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const overlay = (
        <div
            className={`${position} inset-0 z-50 max-w-screen flex items-center justify-center p-3 overflow-y-auto ${className}`}
            onClick={onClose}
        >
            <div className={`${contentClassName} my-auto`} onClick={e => e.stopPropagation()}>
                {children}
            </div>
        </div>
    );

    if (typeof document === 'undefined') return overlay;
    return createPortal(overlay, document.body);
}
