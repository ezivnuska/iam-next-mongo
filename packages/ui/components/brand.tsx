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
                <span className='font-bold text-white flex flex-col items-center leading-tight text-sm @[48px]:text-base @[64px]:text-lg p-0.5 shadow-[0_0_8px_3px_rgb(107_114_128_/_0.5)]'>
                    <span>iam</span>
                    <span>eric</span>
                </span>
            </Link>
        );
    }
    if (compact) {
        return (
            <Link href={href} className='no-underline' style={{ color: 'inherit' }}>
                <span className='font-bold leading-none text-white flex flex-wrap justify-center text-base @[100px]:text-lg @[140px]:text-xl p-0.5 shadow-[0_0_8px_3px_rgb(107_114_128_/_0.5)]'>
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
                className='font-bold leading-none text-white whitespace-nowrap p-0.5 shadow-[0_0_8px_3px_rgb(107_114_128_/_0.5)]'
                style={{ fontSize: 'clamp(18px, 4vw, 32px)' }}
            >
                iameric
            </span>
        </Link>
    );
}
