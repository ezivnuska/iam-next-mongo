// app/layout.tsx

import '@/app/ui/global.css';
import { ubuntu } from '@iam/ui';
import NextTopLoader from 'nextjs-toploader';
import { auth } from '@/app/lib/auth';
import { UserProvider } from '@/app/lib/providers/user-provider';
import { ThemeProvider } from '@iam/ui';
import { AuthModalProvider } from '@/app/lib/providers/auth-modal-provider';
import { SocketProvider } from '@/app/lib/providers/socket-provider';
import { TitleProvider } from '@/app/games/lib/providers/title-provider';
import { TileProvider } from '@/app/games/lib/providers/tile-provider';
import type { Viewport } from 'next';
import AppShell from './ui/layout/screen/app-shell';

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    maximumScale: 5,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
    const session = await auth();
    return (
        <html lang='en' suppressHydrationWarning>
            <head>
                <script
                    dangerouslySetInnerHTML={{
                        __html: `
                            (function() {
                                const theme = localStorage.getItem('theme') || 'system';
                                const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
                                const applied = theme === 'system' ? systemTheme : theme;
                                document.documentElement.classList.add(applied);
                            })();
                        `,
                    }}
                />
            </head>
            <body className={`${ubuntu.className} antialiased overflow-hidden flex flex-col bg-black`} style={{ height: '100dvh' }}>
                <NextTopLoader color='#3b82f6' showSpinner={false} />
                <UserProvider initialUser={session?.user ?? null}>
                    <ThemeProvider>
                        <AuthModalProvider>
                            <TitleProvider>
                                <TileProvider>
                                    <SocketProvider>
                                        <AppShell>
                                            {children}
                                        </AppShell>
                                    </SocketProvider>
                                </TileProvider>
                            </TitleProvider>
                        </AuthModalProvider>
                    </ThemeProvider>
                </UserProvider>
            </body>
        </html>
    );
}
