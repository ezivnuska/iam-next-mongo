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
                <span className='font-bold text-white flex flex-row flex-wrap justify-center items-center leading-tight text-sm @[48px]:text-base @[64px]:text-lg p-0.5'>
                    <span className='whitespace-nowrap'>iam</span>
                    <span className='whitespace-nowrap'>eric</span>
                </span>
            </Link>
        );
    }
    if (compact) {
        return (
            <Link href={href} className='no-underline' style={{ color: 'inherit' }}>
                <span className='font-bold text-white flex flex-col items-center leading-tight text-sm @[48px]:text-base @[64px]:text-lg p-0.5'>
                    <span className='whitespace-nowrap'>iam</span>
                    <span className='whitespace-nowrap hidden @[80px]:block'>eric</span>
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
                className='font-bold leading-none text-white whitespace-nowrap p-0.5'
                style={{ fontSize: 'clamp(18px, 4vw, 32px)' }}
            >
                iameric
            </span>
        </Link>
    );
}
