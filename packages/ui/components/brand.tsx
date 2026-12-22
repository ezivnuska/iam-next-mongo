'use client';

import Link from 'next/link';

interface BrandProps {
    href?: string;
    compact?: boolean;
    stacked?: boolean;
}

export default function Brand({ href = '/', compact = false, stacked = false }: BrandProps) {
    if (stacked) {
        return (
            <Link href={href} className='no-underline' style={{ color: 'inherit' }}>
                <span className='font-bold text-white flex flex-col items-center leading-tight text-xs @[48px]:text-sm @[64px]:text-base'>
                    <span>iam</span>
                    <span>eric</span>
                </span>
            </Link>
        );
    }
    if (compact) {
        return (
            <Link href={href} className='no-underline' style={{ color: 'inherit' }}>
                <span className='font-bold leading-none text-white flex flex-wrap justify-center text-base @[100px]:text-lg @[140px]:text-xl'>
                    <span>iam</span>
                    <span className='hidden @[80px]:inline'>eric</span>
                </span>
            </Link>
        );
    }
    return (
        <Link
            href={href}
            className='no-underline'
            style={{ color: 'inherit' }}
        >
            <span
                className='font-bold leading-none text-white whitespace-nowrap'
                style={{ fontSize: 'clamp(18px, 4vw, 32px)' }}
            >
                iameric
            </span>
        </Link>
    );
}
