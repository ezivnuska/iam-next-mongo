interface GameBoardProps {
    children: React.ReactNode;
}

export default function GameBoard({ children }: GameBoardProps) {
    return (
        <div className='relative flex flex-col flex-1 min-h-0 min-w-0 px-1 py-1'>
            {children}
        </div>
    );
}
