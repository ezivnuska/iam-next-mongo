import { TitleProvider } from '@/app/games/lib/providers/title-provider';
import { TileProvider } from '@/app/games/lib/providers/tile-provider';

export default function GamesLayout({ children }: { children: React.ReactNode }) {
    return (
        <TitleProvider>
            <TileProvider>
                {children}
            </TileProvider>
        </TitleProvider>
    );
}
