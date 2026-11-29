'use client';

import { useRef, useState, useCallback } from 'react';
import clsx from 'clsx';
import LoadingSpinner from './loading-spinner';

interface PageContentProps {
    children: React.ReactNode;
    header?: React.ReactNode;
    fullscreen?: boolean;
    scrollable?: boolean;
    loading?: boolean;
}

const ANIMATION_DURATION = 400;

export default function PageContent({ children, header, fullscreen = false, scrollable = true, loading = false }: PageContentProps) {
    const lastScrollRef = useRef(0);
    const lockedRef = useRef(false);
    const [headerVisible, setHeaderVisible] = useState(true);

    const setHeaderVisibleLocked = useCallback((visible: boolean) => {
        lockedRef.current = true;
        setHeaderVisible(visible);
        setTimeout(() => { lockedRef.current = false; }, ANIMATION_DURATION);
    }, []);

    const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
        if (!header) return;
        const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
        const scrollableHeight = scrollHeight - clientHeight;
        const clamped = Math.max(0, Math.min(scrollTop, scrollableHeight));
        const delta = clamped - lastScrollRef.current;
        lastScrollRef.current = clamped;
        if (clamped === 0) { setHeaderVisibleLocked(true); return; }
        if (lockedRef.current || scrollableHeight < 120) return;
        if (delta > 4) setHeaderVisibleLocked(false);
        else if (delta < -4) setHeaderVisibleLocked(true);
    }, [header, setHeaderVisibleLocked]);

    return (
        <div className={clsx('@container/page flex flex-1 flex-col min-h-0 min-w-0 w-full mx-auto bg-white', {
            'max-w-content': !fullscreen,
        })}>
            {header && (
                <div
                    className='transition-[max-height,opacity] duration-[400ms] ease-in-out'
                    style={{ maxHeight: headerVisible ? '200px' : '0', opacity: headerVisible ? 1 : 0, pointerEvents: headerVisible ? 'auto' : 'none', overflow: 'visible' }}
                >
                    {header}
                </div>
            )}
            <div className={clsx('flex-1 min-h-0 flex flex-col', scrollable ? 'overflow-y-auto' : 'overflow-hidden')} onScroll={handleScroll}>
                {loading ? <LoadingSpinner fullscreen={false} /> : children}
            </div>
        </div>
    );
}
