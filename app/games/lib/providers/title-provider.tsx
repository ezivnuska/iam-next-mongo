'use client';

import { createContext, useContext, useEffect, useState } from 'react';

type ScreenLayout = 'default' | 'game';

interface TitleContextValue {
    title: string | null;
    setTitle: (title: string | null) => void;
    screenLayout: ScreenLayout;
    setScreenLayout: (layout: ScreenLayout) => void;
    joinHandler: (() => void) | null;
    setJoinHandler: (fn: (() => void) | null) => void;
    headerExtra: React.ReactNode | null;
    setHeaderExtra: (node: React.ReactNode | null) => void;
}

const TitleContext = createContext<TitleContextValue>({
    title: null,
    setTitle: () => {},
    screenLayout: 'default',
    setScreenLayout: () => {},
    joinHandler: null,
    setJoinHandler: () => {},
    headerExtra: null,
    setHeaderExtra: () => {},
});

export function TitleProvider({ children }: { children: React.ReactNode }) {
    const [title, setTitle] = useState<string | null>(null);
    const [screenLayout, setScreenLayout] = useState<ScreenLayout>('default');
    const [joinHandler, setJoinHandler] = useState<(() => void) | null>(null);
    const [headerExtra, setHeaderExtra] = useState<React.ReactNode | null>(null);
    return (
        <TitleContext.Provider value={{ title, setTitle, screenLayout, setScreenLayout, joinHandler, setJoinHandler, headerExtra, setHeaderExtra }}>
            {children}
        </TitleContext.Provider>
    );
}

export function useTitle() {
    return useContext(TitleContext);
}

export function useSetTitle(title: string) {
    const { setTitle } = useTitle();
    useEffect(() => {
        setTitle(title);
        return () => setTitle(null);
    }, [title, setTitle]);
}

export function useSetScreenLayout(layout: ScreenLayout) {
    const { setScreenLayout } = useTitle();
    useEffect(() => {
        setScreenLayout(layout);
        return () => setScreenLayout('default');
    }, [layout, setScreenLayout]);
}

export function SetTitle({ title }: { title: string }) {
    useSetTitle(title);
    return null;
}

export function useSetJoinHandler(handler: (() => void) | null) {
    const { setJoinHandler } = useTitle();
    useEffect(() => {
        setJoinHandler(() => handler);
        return () => setJoinHandler(null);
    }, [handler]);
}

export function useSetHeaderExtra(node: React.ReactNode | null) {
    const { setHeaderExtra } = useTitle();
    useEffect(() => {
        setHeaderExtra(node);
        return () => setHeaderExtra(null);
    }, [node, setHeaderExtra]);
}
