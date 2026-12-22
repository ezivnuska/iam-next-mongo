'use client';

import clsx from 'clsx';

interface AlertProps {
    children: React.ReactNode;
    variant?: 'error';
    className?: string;
}

export default function Alert({ children, variant = 'error', className }: AlertProps) {
    return (
        <div className={clsx(
            'p-3 rounded-lg text-sm',
            variant === 'error' && 'bg-red-900/50 border border-red-700 text-red-300',
            className,
        )}>
            {children}
        </div>
    );
}
