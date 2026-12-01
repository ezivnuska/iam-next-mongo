'use client';

import { useState, useEffect } from 'react';
import { getSentInvitations } from '@/app/lib/actions/invitations';
import { useSocket } from '@/app/lib/providers/socket-provider';
import { useSocketListener } from '@/app/lib/hooks/use-socket-listener';
import { SOCKET_EVENTS } from '@/app/lib/socket/events';

type Invitation = { id: string; email: string; createdAt: string };

interface PendingInvitationsListProps {
    refreshTrigger?: number;
}

export default function PendingInvitationsList({ refreshTrigger }: PendingInvitationsListProps) {
    const [invitations, setInvitations] = useState<Invitation[]>([]);
    const { socket } = useSocket();

    const load = () => getSentInvitations().then(setInvitations).catch(() => {});

    useEffect(() => { load(); }, [refreshTrigger]);

    useSocketListener(socket, SOCKET_EVENTS.FRIEND_REQUEST_ACCEPTED, load);

    if (invitations.length === 0) return null;

    return (
        <section className='flex flex-col gap-3 px-4 pt-4'>
            <h2 className='text-sm font-semibold text-gray-500 uppercase tracking-wide'>
                Pending Invitations ({invitations.length})
            </h2>
            <div className='flex flex-col gap-2'>
                {invitations.map(inv => (
                    <div key={inv.id} className='flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 px-3 py-2'>
                        <div>
                            <p className='text-sm font-medium text-gray-900'>{inv.email}</p>
                            <p className='text-xs text-gray-400'>Invited {new Date(inv.createdAt).toLocaleDateString()}</p>
                        </div>
                    </div>
                ))}
            </div>
        </section>
    );
}
