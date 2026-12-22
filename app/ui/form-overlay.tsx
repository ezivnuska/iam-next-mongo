'use client';

interface FormOverlayProps {
    loading: boolean;
    children: React.ReactNode;
}

export default function FormOverlay({ loading, children }: FormOverlayProps) {
    return (
        <div className='relative'>
            {children}
            {loading && (
                <div className='absolute inset-0 z-10 flex items-center justify-center rounded-lg bg-black/50 pointer-events-auto'>
                    <div className='w-6 h-6 rounded-full border-2 border-white/20 border-t-white animate-spin' />
                </div>
            )}
        </div>
    );
}
