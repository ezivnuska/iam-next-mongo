'use client';

import { useRef, useLayoutEffect, useEffect } from 'react';
import clsx from 'clsx';

interface TabItem {
    value: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    action?: React.ReactNode;
    badge?: number;
}

interface ContentTabBarProps {
    tabs: TabItem[];
    activeTab: string;
    onTabChange: (tab: string) => void;
}

export default function ContentTabBar({ tabs, activeTab, onTabChange }: ContentTabBarProps) {
    const buttonRefs = useRef<(HTMLDivElement | null)[]>([]);
    const indicatorRef = useRef<HTMLDivElement>(null);
    const prevPos = useRef<{ left: number; width: number } | null>(null);
    const tabsRef = useRef(tabs);
    tabsRef.current = tabs;

    useLayoutEffect(() => {
        const activeIndex = tabsRef.current.findIndex(t => t.value === activeTab);
        const btn = buttonRefs.current[activeIndex];
        const ind = indicatorRef.current;
        if (!btn || !ind) return;

        const newLeft = btn.offsetLeft;
        const newWidth = btn.offsetWidth;

        if (prevPos.current) {
            const { left: oldLeft, width: oldWidth } = prevPos.current;
            ind.style.transition = 'none';
            ind.style.left = `${oldLeft}px`;
            ind.style.width = `${oldWidth}px`;
            requestAnimationFrame(() => {
                ind.style.transition = 'left 300ms ease-in-out, width 300ms ease-in-out';
                ind.style.left = `${newLeft}px`;
                ind.style.width = `${newWidth}px`;
            });
        } else {
            ind.style.left = `${newLeft}px`;
            ind.style.width = `${newWidth}px`;
        }

        prevPos.current = { left: newLeft, width: newWidth };
    }, [activeTab]);

    // Reposition without animation on resize
    useEffect(() => {
        const reposition = () => {
            const activeIndex = tabsRef.current.findIndex(t => t.value === activeTab);
            const btn = buttonRefs.current[activeIndex];
            const ind = indicatorRef.current;
            if (!btn || !ind) return;
            ind.style.transition = 'none';
            ind.style.left = `${btn.offsetLeft}px`;
            ind.style.width = `${btn.offsetWidth}px`;
            prevPos.current = { left: btn.offsetLeft, width: btn.offsetWidth };
        };
        window.addEventListener('resize', reposition);
        return () => window.removeEventListener('resize', reposition);
    }, [activeTab]);

    return (
        <div className='relative flex w-full h-14 bg-gray-900 border-b border-gray-700 text-white'>
            <div
                ref={indicatorRef}
                className='absolute bottom-0 h-0.5 bg-white pointer-events-none'
            />
            {tabs.map((tab, index) => {
                const isActive = tab.value === activeTab;
                return (
                    <div
                        key={tab.value}
                        ref={el => { buttonRefs.current[index] = el; }}
                        role='tab'
                        aria-selected={isActive}
                        tabIndex={isActive ? 0 : -1}
                        onClick={() => !isActive && onTabChange(tab.value)}
                        className={clsx(
                            'flex items-center basis-12 overflow-hidden transition-all duration-300 ease-in-out cursor-pointer',
                            isActive
                                ? 'grow shrink px-4 justify-between text-white bg-gray-700'
                                : 'grow-0 shrink-0 justify-center text-gray-400 hover:text-white',
                        )}
                    >
                        <div className='flex items-center'>
                            <div className='relative shrink-0'>
                                <tab.icon className='w-6 h-6' />
                                {!!tab.badge && tab.badge > 0 && (
                                    <span className='absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full text-[8px] font-bold flex items-center justify-center leading-none'>
                                        {tab.badge > 9 ? '9+' : tab.badge}
                                    </span>
                                )}
                            </div>
                            <span className={clsx(
                                'text-sm font-semibold whitespace-nowrap transition-all duration-300 overflow-hidden',
                                isActive ? 'opacity-100 max-w-32 ml-2' : 'opacity-0 max-w-0',
                            )}>
                                {tab.label}
                            </span>
                        </div>
                        {isActive && tab.action && (
                            <div className='animate-appear shrink-0'>
                                {tab.action}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
