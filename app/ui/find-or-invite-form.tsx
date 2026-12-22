// app/ui/find-or-invite-form.tsx

'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Alert } from '@iam/ui';
import FormOverlay from '@/app/ui/form-overlay';
import { searchUserByEmail } from '@/app/lib/actions/users';
import { sendInviteAction, checkExistingInvitation } from '@/app/lib/actions/invitations';
import FriendshipButton from '@/app/ui/friendship/friendship-button';

type PublicUser = { id: string; username: string };

type State =
    | { kind: 'idle' }
    | { kind: 'found'; user: PublicUser }
    | { kind: 'not-found'; email: string; alreadyInvited: boolean }
    | { kind: 'invited'; email: string }
    | { kind: 'error'; message: string };

interface FindOrInviteFormProps {
    dark?: boolean;
    onClose?: () => void;
    onInviteSent?: () => void;
}

export default function FindOrInviteForm({ dark = false, onClose, onInviteSent }: FindOrInviteFormProps) {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [state, setState] = useState<State>({ kind: 'idle' });

    const handleSearch = async (e: FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const [user, alreadyInvited] = await Promise.all([
                searchUserByEmail(email),
                checkExistingInvitation(email),
            ]);
            if (user) setState({ kind: 'found', user });
            else setState({ kind: 'not-found', email, alreadyInvited });
        } catch {
            setState({ kind: 'error', message: 'Something went wrong. Try again.' });
        } finally {
            setLoading(false);
        }
    };

    const handleInvite = async () => {
        if (state.kind !== 'not-found') return;
        setLoading(true);
        try {
            await sendInviteAction(state.email);
            setState({ kind: 'invited', email: state.email });
            onInviteSent?.();
            onClose?.();
        } catch {
            setState({ kind: 'error', message: 'Failed to send invitation.' });
        } finally {
            setLoading(false);
        }
    };

    const reset = () => { setState({ kind: 'idle' }); setEmail(''); };

    return (
        <div className='px-4 py-6 flex flex-col gap-4'>
            <div className='flex items-start justify-between gap-2'>
                <div>
                    <h2 className={`text-lg font-bold ${dark ? 'text-white' : 'text-gray-900'}`}>Find Users. Invite Friends.</h2>
                    <p className={`mt-1 text-sm ${dark ? 'text-gray-300' : 'text-gray-500'}`}>Search by email to connect or invite.</p>
                </div>
                {onClose && (
                    <button onClick={onClose} className={`shrink-0 mt-0.5 ${dark ? 'text-white/40 hover:text-white/70' : 'text-gray-400 hover:text-gray-600'}`} aria-label='Close'>
                        ✕
                    </button>
                )}
            </div>
            <FormOverlay loading={loading}>
            <form onSubmit={handleSearch} className='flex gap-2'>
                <input
                    type='email'
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder='Search by email'
                    className={`flex-1 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 ${dark ? 'border-white/40 bg-transparent text-white placeholder-white/40 focus:ring-white/30' : 'border-gray-300 focus:ring-blue-300'}`}
                    required
                    disabled={loading}
                />
                <button
                    type='submit'
                    disabled={loading}
                    className={`px-4 py-2 text-sm font-medium rounded-lg disabled:opacity-50 ${dark ? 'bg-gray-700 text-white hover:bg-gray-600' : 'bg-gray-900 text-white'}`}
                >
                    {loading ? '…' : 'Search'}
                </button>
            </form>
            </FormOverlay>

            {state.kind === 'found' && (
                <div className='flex items-center justify-between gap-3'>
                    <div className='flex items-center gap-3 min-w-0'>
                        <Link href={`/users/${state.user.username}`} className={`text-sm font-medium hover:underline truncate ${dark ? 'text-sky-300' : 'text-blue-600'}`}>
                            {state.user.username}
                        </Link>
                        <FriendshipButton userId={state.user.id} username={state.user.username} />
                    </div>
                    <button onClick={reset} className={`text-xs shrink-0 ${dark ? 'text-white/40 hover:text-white/60' : 'text-gray-400 hover:text-gray-600'}`}>Clear</button>
                </div>
            )}

            {state.kind === 'not-found' && (
                <div className='flex items-center justify-between text-sm'>
                    <span className={dark ? 'text-gray-300' : 'text-gray-500'}>No account found.</span>
                    <div className='flex gap-2'>
                        <button
                            onClick={handleInvite}
                            disabled={loading || state.alreadyInvited}
                            className={`text-sm font-medium hover:underline disabled:opacity-50 disabled:cursor-not-allowed disabled:no-underline ${dark ? 'text-sky-300' : 'text-blue-600'}`}
                        >
                            {state.alreadyInvited ? 'Invitation sent' : 'Send invitation'}
                        </button>
                        <button onClick={reset} className={`text-xs ${dark ? 'text-white/40 hover:text-white/60' : 'text-gray-400 hover:text-gray-600'}`}>Clear</button>
                    </div>
                </div>
            )}

            {state.kind === 'invited' && (
                <div className='flex items-center justify-between text-sm'>
                    <span className={dark ? 'text-gray-300' : 'text-gray-600'}>Invitation sent to <span className='font-medium'>{state.email}</span>.</span>
                    <button onClick={reset} className={`text-xs ${dark ? 'text-white/40 hover:text-white/60' : 'text-gray-400 hover:text-gray-600'}`}>Clear</button>
                </div>
            )}

            {state.kind === 'error' && <Alert>{state.message}</Alert>}
        </div>
    );
}
