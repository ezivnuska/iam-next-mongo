'use client';

import clsx from 'clsx';
import Link from 'next/link';

interface BrandProps {
    href?: string;
    compact?: boolean;
    stacked?: boolean;
    className?: string;
}

export default function Brand({ href = '/', compact = false, stacked = false, className }: BrandProps) {
    if (stacked) {
        return (
            <Link href={href} className={clsx('no-underline', className)} style={{ color: 'inherit' }}>
                <span className='font-bold text-white flex flex-row flex-wrap justify-center items-center leading-tight text-sm @[48px]:text-base @[64px]:text-lg px-0.5 py-1 @[48px]:py-1.5 @[64px]:py-2'>
                    <span className='whitespace-nowrap'>iam</span>
                    <span className='whitespace-nowrap'>eric</span>
                </span>
            </Link>
        );
    }
    if (compact) {
        return (
            <Link href={href} className={clsx('no-underline', className)} style={{ color: 'inherit' }}>
                <span className='font-bold text-white flex flex-col items-center leading-tight text-sm @[48px]:text-base @[64px]:text-lg px-0.5 py-1 @[48px]:py-1.5 @[64px]:py-2'>
                    <span className='whitespace-nowrap'>iam</span>
                    <span className='whitespace-nowrap'>eric</span>
                </span>
            </Link>
        );
    }
    return (
        <Link
            href={href}
            className={clsx('no-underline', className)}
            style={{ color: 'inherit' }}
        >
            <span
                className='font-bold leading-none text-white whitespace-nowrap px-0.5 py-1 @[48px]:py-1.5 @[64px]:py-2'
                style={{ fontSize: 'clamp(18px, 4vw, 32px)' }}
            >
                iameric
            </span>
        </Link>
    );
}
