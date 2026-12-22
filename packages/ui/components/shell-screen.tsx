'use client';

import Screen from './screen';
import type { ScreenProps } from './screen';
import { FooterProvider, useFooter } from '../providers/footer-provider';

type ShellScreenProps = Omit<ScreenProps, 'footer'>;

export default function ShellScreen({ children, ...screenProps }: ShellScreenProps) {
    return (
        <FooterProvider>
            <ShellScreenInner {...screenProps}>{children}</ShellScreenInner>
        </FooterProvider>
    );
}

function ShellScreenInner({ children, ...screenProps }: ShellScreenProps) {
    const { footer } = useFooter();
    return (
        <Screen {...screenProps} footer={footer}>
            {children}
        </Screen>
    );
}
