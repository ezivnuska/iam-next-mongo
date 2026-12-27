'use client';

import { UserAvatar } from '@iam/ui';
import type { Player } from '@/app/games/poker/lib/definitions/poker';

interface PlayerRowHeaderProps {
    player: Player;
}

export default function PlayerRowHeader({ player }: PlayerRowHeaderProps) {
    return (
        <div className='relative w-12 h-12 shrink-0 rounded-full overflow-hidden'>
            <UserAvatar username={player.username} isAI={player.isAI} />
        </div>
    );
}
