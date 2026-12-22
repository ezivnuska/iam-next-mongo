import { TitleProvider } from '@/app/games/lib/providers/title-provider';

export default function GamesLayout({ children }: { children: React.ReactNode }) {
    return (
        <TitleProvider>
            {children}
        </TitleProvider>
    );
}
