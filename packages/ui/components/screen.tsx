'use client';

import { Suspense, useRef, useEffect } from 'react';
import clsx from 'clsx';
import { useHorizontalLayout } from '../hooks/use-horizontal-layout';
import { useSmallScreen } from '../hooks/use-small-screen';
import { BreadcrumbProvider } from '../providers/breadcrumb-provider';
import Brand from './brand';
import HeaderBar from './header-bar';

export interface ScreenProps {
    children: React.ReactNode;
    userControls?: React.ReactNode;
    appNav?: React.ReactNode;
    nav?: React.ReactNode;
    extras?: React.ReactNode;
    footer?: React.ReactNode;
    brandHref?: string;
    headerReady?: boolean;
    chromeVisible?: boolean;
    centerAside?: boolean;
    layout?: 'default' | 'game';
    headerEnd?: React.ReactNode;
}

export default function Screen({
    children,
    userControls,
    appNav,
    nav,
    extras,
    footer,
    brandHref,
    headerReady = true,
    chromeVisible = true,
    centerAside = false,
    layout = 'default',
    headerEnd,
}: ScreenProps) {
    const horizontalLayout = useHorizontalLayout();
    const loggedIn = !!userControls;
    const navRef = useRef<HTMLElement>(null);
    const footerRef = useRef<HTMLDivElement>(null);

    const isLandscape = horizontalLayout === true;
    const isPortrait = horizontalLayout === false;

    const isSmallScreen = useSmallScreen();

    const leftAsideWidth = isLandscape ? 'clamp(60px, 12.5cqi, 160px)' : undefined;
    const rightAsideWidth = (isLandscape && layout !== 'game') ? 'clamp(60px, 12.5cqi, 160px)' : undefined;
    const mainMaxWidth = isLandscape
        ? (layout === 'game'
            ? 'calc(100cqi - clamp(60px, 12.5cqi, 160px))'
            : 'calc(100cqi - 2 * clamp(60px, 12.5cqi, 160px))')
        : undefined;

    const chromeIn = chromeVisible && headerReady;

    useEffect(() => {
        if (isLandscape) {
            document.documentElement.style.setProperty('--nav-height', '0px');
            return;
        }
        const el = navRef.current;
        if (!el) return;
        const sync = () => document.documentElement.style.setProperty('--nav-height', `${el.offsetHeight}px`);
        sync();
        const obs = new ResizeObserver(sync);
        obs.observe(el);
        return () => obs.disconnect();
    }, [isLandscape, isPortrait]);

    useEffect(() => {
        if (!isPortrait || !footer || layout === 'game') {
            document.documentElement.style.setProperty('--footer-height', '0px');
            return;
        }
        const el = footerRef.current;
        if (!el) return;
        const sync = () => document.documentElement.style.setProperty('--footer-height', `${el.offsetHeight}px`);
        sync();
        const obs = new ResizeObserver(sync);
        obs.observe(el);
        return () => obs.disconnect();
    }, [isPortrait, footer]);

    const content = <Suspense fallback={null}>{children}</Suspense>;

    return (
        <BreadcrumbProvider>
            {extras}
            {isLandscape && (
                <aside
                    style={{ width: leftAsideWidth, paddingBottom: 'clamp(12px, 3cqi, 24px)' }}
                    className={clsx(
                        'fixed left-0 top-0 h-dvh flex flex-col bg-gray-900 text-white z-10',
                        'transition-transform duration-500',
                        chromeIn ? 'translate-x-0' : '-translate-x-full',
                    )}
                >
                    <div className={clsx('@container flex flex-col h-full w-full ml-auto px-2', { 'justify-between': !loggedIn && !!headerEnd, 'items-center': centerAside })}>
                        {loggedIn ? (
                            <>
                                <HeaderBar className='justify-center'>
                                    <Brand href={brandHref} compact short={isSmallScreen} />
                                </HeaderBar>
                                <div className='flex flex-col flex-1 items-center justify-center'>
                                    {appNav}
                                    {nav}
                                </div>
                                {headerEnd && <div className='flex justify-center pb-4'>{headerEnd}</div>}
                            </>
                        ) : (
                            <>
                                <div>
                                    <HeaderBar className='justify-center'>
                                        <Brand href={brandHref} compact short={isSmallScreen} />
                                    </HeaderBar>
                                    {appNav && <div className='flex flex-col w-full'>{appNav}</div>}
                                    {nav && <div className='flex flex-col w-full'>{nav}</div>}
                                </div>
                                {headerEnd && <div>{headerEnd}</div>}
                            </>
                        )}
                    </div>
                </aside>
            )}
            {isPortrait && (
                <header
                    ref={navRef}
                    className={clsx(
                        'fixed top-0 left-0 right-0 z-10 bg-gray-900 text-white',
                        'transition-transform duration-500',
                        chromeIn ? 'translate-y-0' : '-translate-y-full',
                    )}
                >
                    <div className='flex items-stretch w-full' style={{ height: 'clamp(56px, 12.5cqh, 80px)' }}>
                        <div className='@container flex-1 flex items-center justify-center'>
                            <Brand href={brandHref} stacked />
                        </div>
                        <div className='flex-[3] h-full flex items-stretch'>
                            {appNav}
                            {nav}
                        </div>
                        <div className='@container flex-1 flex items-center justify-center gap-2'>
                            {headerEnd}
                            <div className='size-6 @[48px]:size-8 @[64px]:size-10 @[80px]:size-12'>
                                {userControls}
                            </div>
                        </div>
                    </div>
                </header>
            )}
            <main
                style={{
                    maxWidth: mainMaxWidth ? `min(${mainMaxWidth}, var(--max-width-content))` : 'var(--max-width-content)',
                    ...(isLandscape ? { marginLeft: leftAsideWidth, marginRight: rightAsideWidth } : {}),
                    ...(isPortrait ? { paddingTop: chromeIn ? 'clamp(56px, 12.5cqh, 80px)' : '0px' } : {}),
                    ...(isPortrait && footer ? { paddingBottom: chromeIn ? 'var(--footer-height)' : '0px' } : {}),
                }}
                className={clsx(
                    '@container/main flex flex-col flex-1 min-h-0 overflow-x-hidden',
                    isPortrait && 'mx-auto w-full',
                    chromeVisible && 'transition-opacity duration-300',
                    !chromeVisible || headerReady ? 'opacity-100' : 'opacity-0',
                )}
            >
                {content}
            </main>
            {layout !== 'game' && ((footer && isPortrait) || isLandscape) && (
                <div
                    ref={footerRef}
                    style={isLandscape ? { width: rightAsideWidth } : undefined}
                    className={clsx(
                        '@container fixed z-10 bg-gray-900 text-white',
                        'transition-transform duration-500',
                        isPortrait
                            ? clsx('bottom-0 left-0 right-0 border-t border-gray-700', chromeIn ? 'translate-y-0' : 'translate-y-full')
                            : clsx('right-0 top-0 h-dvh', chromeIn ? 'translate-x-0' : 'translate-x-full'),
                    )}
                >
                    {isLandscape ? (
                        <div className='@container flex flex-col h-full w-full mr-auto px-2'>
                            {userControls && (
                                <div className='flex justify-center w-full py-3'>
                                    <div className='w-3/4'>
                                        {userControls}
                                    </div>
                                </div>
                            )}
                            <div className='flex flex-col flex-1 items-center justify-center'>
                                {footer}
                            </div>
                        </div>
                    ) : footer}
                </div>
            )}
        </BreadcrumbProvider>
    );
}
