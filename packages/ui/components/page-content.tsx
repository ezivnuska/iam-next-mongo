'use client';

import { useRef, useState, useCallback, useLayoutEffect } from 'react';
import clsx from 'clsx';
import LoadingSpinner from './loading-spinner';

interface PageContentProps {
    children: React.ReactNode;
    header?: React.ReactNode;
    fullscreen?: boolean;
    scrollable?: boolean;
    loading?: boolean;
}

const ANIMATION_DURATION = 250;

export default function PageContent({ children, header, fullscreen = false, scrollable = true, loading = false }: PageContentProps) {
    const lastScrollRef = useRef(0);
    const lockedRef = useRef(false);
    const [headerVisible, setHeaderVisible] = useState(true);
    const headerRef = useRef<HTMLDivElement>(null);
    const [headerHeight, setHeaderHeight] = useState(0);

    useLayoutEffect(() => {
        if (!header || !headerRef.current) return;
        const el = headerRef.current;
        setHeaderHeight(el.offsetHeight);
        const obs = new ResizeObserver(() => setHeaderHeight(el.offsetHeight));
        obs.observe(el);
        return () => obs.disconnect();
    }, [header]);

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
        if (delta > 10) setHeaderVisibleLocked(false);
        else if (delta < -10) setHeaderVisibleLocked(true);
    }, [header, setHeaderVisibleLocked]);

    const easing = headerVisible ? 'ease-out' : 'ease-in';

    return (
        <div className={clsx('@container/page relative flex flex-1 flex-col min-h-0 min-w-0 w-full mx-auto bg-white overflow-hidden', {
            'max-w-content': !fullscreen,
        })}>
            {header && (
                <div
                    ref={headerRef}
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        zIndex: 10,
                        transform: headerVisible ? 'translateY(0)' : 'translateY(-100%)',
                        transition: `transform ${ANIMATION_DURATION}ms ${easing}`,
                        pointerEvents: headerVisible ? 'auto' : 'none',
                    }}
                >
                    {header}
                </div>
            )}
            <div
                className={clsx('flex-1 min-h-0 flex flex-col scrollbar-hide', scrollable ? 'overflow-y-auto' : 'overflow-hidden')}
                style={{ paddingTop: headerHeight || undefined }}
                onScroll={handleScroll}
            >
                {loading ? <LoadingSpinner fullscreen={false} /> : children}
            </div>
        </div>
    );
}
