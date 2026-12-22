'use client';

import { useState } from 'react';
import { FormInput, Alert } from '@iam/ui';
import FormOverlay from '@/app/ui/form-overlay';
import { useUser } from '@/app/lib/providers/user-provider';
import { deleteAccount } from '@/app/lib/actions/account';

export default function DeleteAccountSection() {
    const { user, signOut } = useUser();
    const [confirming, setConfirming] = useState(false);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const username = user?.username ?? '';
    const confirmed = input === username;

    const handleDelete = async () => {
        if (!confirmed) return;
        setLoading(true);
        setError('');
        try {
            await deleteAccount();
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : 'Something went wrong.');
            setLoading(false);
            return;
        }
        // Account deleted — sign out regardless of whether signOut() throws.
        try {
            await signOut();
        } catch {
            // signOut failing after a successful deletion is non-fatal; force a reload.
            window.location.href = '/';
        }
    };

    if (!confirming) {
        return (
            <div className='flex flex-col gap-2'>
                <p className='text-sm text-gray-400'>Permanently deletes your account and all associated content.</p>
                <button
                    onClick={() => setConfirming(true)}
                    className='self-start px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors'
                >
                    Delete account
                </button>
            </div>
        );
    }

    return (
        <FormOverlay loading={loading}>
        <div className='flex flex-col gap-3'>
            <p className='text-sm text-gray-300'>
                This cannot be undone. All your posts, memories, images, and account data will be permanently deleted.
            </p>
            <p className='text-sm text-gray-300'>
                Type <span className='font-mono font-semibold'>{username}</span> to confirm.
            </p>
            <FormInput
                type='text'
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder={username}
                className='w-full max-w-xs'
                ring='red'
                disabled={loading}
                autoFocus
            />
            {error && <Alert>{error}</Alert>}
            <div className='flex gap-2'>
                <button
                    onClick={handleDelete}
                    disabled={!confirmed || loading}
                    className='px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors'
                >
                    {loading ? 'Deleting…' : 'Permanently delete'}
                </button>
                <button
                    onClick={() => { setConfirming(false); setInput(''); }}
                    disabled={loading}
                    className='px-4 py-2 text-sm font-medium text-gray-300 bg-gray-700 rounded-lg hover:bg-gray-600 transition-colors'
                >
                    Cancel
                </button>
            </div>
        </div>
        </FormOverlay>
    );
}
