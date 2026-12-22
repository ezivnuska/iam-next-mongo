'use client';

import { useState, useEffect } from 'react';

export type ImageLoadState = 'loading' | 'loaded' | 'error';

export function useImageLoadState(url?: string | null): ImageLoadState {
    const [loadState, setLoadState] = useState<ImageLoadState>('loading');
    useEffect(() => {
        if (!url) return;
        setLoadState('loading');
        let cancelled = false;
        const img = new window.Image();
        img.onload = () => { if (!cancelled) setLoadState('loaded'); };
        img.onerror = () => { if (!cancelled) setLoadState('error'); };
        img.src = url;
        return () => { cancelled = true; };
    }, [url]);
    return loadState;
}
