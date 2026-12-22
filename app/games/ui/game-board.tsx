interface GameBoardProps {
    children: React.ReactNode;
}

export default function GameBoard({ children }: GameBoardProps) {
    return (
        <div className='flex flex-1 min-h-0 min-w-0 items-center justify-center p-4'>
            <div className='relative flex flex-col items-center justify-center w-full h-full'>
                {children}
            </div>
        </div>
    );
}
