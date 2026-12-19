'use client';

import { TileProvider } from '@/app/games/lib/providers/tile-provider';

export default function GamesLayout({ children }: { children: React.ReactNode }) {
    return (
        <TileProvider>
            {children}
        </TileProvider>
    );
}
