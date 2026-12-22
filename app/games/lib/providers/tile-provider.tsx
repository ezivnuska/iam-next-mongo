// app/lib/providers/tile-provider.tsx

"use client";

import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useReducer,
    useRef,
    useState,
    ReactNode,
} from 'react'
import { Direction, EmptyPosition, GameStatus, Score, TileType } from '@/app/lib/definitions/tiles'
import { useUser } from '@/app/lib/providers/user-provider'

// ------------------ Types ------------------

export type TileState = {
    level: number
    status: GameStatus
    ticks: number
    tiles: TileType[]
}

export type TileAction =
    | { type: 'TICK' }
    | { type: 'SET_STATUS'; payload: GameStatus }
    | { type: 'SET_TILES'; payload: TileType[] }
    | { type: 'RESET_TICKS' }

export type TileContextValue = TileState & {
    ticking: boolean
    time?: string
    scores: Score[]
    clearScores: () => void
    getSpace: (tiles: TileType[]) => EmptyPosition
    setStatus: (status: GameStatus) => void
    setTiles: (tiles: TileType[]) => void
    startTicker: () => void
    stopTicker: () => void
    tick: () => void
    resetTicks: () => void
}

// ------------------ Initial State ------------------

const initialState: TileState = {
    level: 4,
    status: GameStatus.IDLE,
    ticks: 0,
    tiles: [],
}

export const TileContext = createContext<TileContextValue>({} as TileContextValue)

// ------------------ Reducer ------------------

const reducer = (state: TileState, action: TileAction): TileState => {
    switch (action.type) {
        case 'TICK':
            return { ...state, ticks: state.ticks + 1 }
        case 'SET_STATUS':
            return { ...state, status: action.payload }
        case 'SET_TILES':
            return { ...state, tiles: action.payload }
        case 'RESET_TICKS':
            return { ...state, ticks: 0 }
        default:
            throw new Error(`Unhandled action type: ${(action as { type: string }).type}`)
    }
}

// ------------------ Provider ------------------

type TileProviderProps = {
    children: ReactNode
}

export const TileProvider: React.FC<TileProviderProps> = ({ children }) => {
    const { user } = useUser()
    const [state, dispatch] = useReducer(reducer, initialState)
    const tickerRef = useRef<NodeJS.Timeout | null>(null)
    const [ticking, setTicking] = useState(false)
    const [scores, setScores] = useState<Score[]>([])
    const [savedScore, setSavedScore] = useState<string>()

    const formattedTime = useMemo(() => {
        const m = Math.floor(state.ticks / 60)
        const s = state.ticks < 60 ? state.ticks : state.ticks % 60
        return `${m > 0 ? (m < 10 ? `0${m}` : `${m}`) : `00`}:${s < 10 ? `0${s}` : s}`
    }, [state.ticks])

    const handleNewScore = useCallback(async (score: string) => {
        try {
            const response = await fetch('/api/tiles/scores', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ score }),
            })
            if (!response.ok) throw new Error(`Failed to save score: ${response.status}`)
            await fetchScores()
        } catch (error) {
            console.error('Error saving score:', error)
        } finally {
            setSavedScore(undefined)
        }
    }, [])

    useEffect(() => {
        if (savedScore && user) {
            handleNewScore(savedScore)
        }
    }, [user, savedScore, handleNewScore])

    const handleWin = async () => {
        setSavedScore(formattedTime as string)
    }

    const clearScores = async () => {
        try {
            await fetch('/api/tiles/scores', { method: 'DELETE' })
        } catch (error) {
            console.error('Error clearing scores:', error)
        }
        stopTicker()
        setStatus(GameStatus.IDLE)
        setScores([])
    }

    const fetchScores = async () => {
        try {
            const res = await fetch('/api/tiles/scores')
            if (!res.ok) return
            const { scores } = await res.json()
            setScores(scores)
        } catch (error) {
            console.error('Error fetching scores:', error)
        }
    }

    useEffect(() => {
        fetchScores()
    }, [])

    useEffect(() => {
        if (!state.status) return
        switch (state.status) {
            case GameStatus.IDLE:
                resetTicks()
                stopTicker()
                initTiles()
            break
            case GameStatus.START:
                resetTicks()
                stopTicker()
                shuffle()
            break
            case GameStatus.PLAYING:
                startTicker()
            break
            case GameStatus.PAUSED:
                stopTicker()
            break
            case GameStatus.RESOLVED:
                resetTicks()
                stopTicker()
                handleWin()
            break
        }
    }, [state.status])

    const resolveTiles = useCallback(() => {
        if (!state.tiles?.length) return false
        let numCorrect = 0
        for (let r = 0; r < state.level; r++) {
            for (let c = 0; c < state.level; c++) {
                const tile = state.tiles.find(t => t.col === c && t.row === r)
                if (!tile || tile.id !== numCorrect) {
                    return false
                }
                if (numCorrect === state.tiles.length - 1) return true
                numCorrect++
            }
        }
    }, [state.tiles])

    useEffect(() => {
        if (state.status === GameStatus.PLAYING && resolveTiles()) {
            setStatus(GameStatus.RESOLVED)
        }
    }, [state.tiles])

    // ------------------ EmptySpace ------------------

    const getEmptyRow = (tiles: TileType[]) => {
        if (tiles) {
            for (let r = 0; r < state.level; r++) {
                const rowTiles = tiles.filter(t => t.row === r)
                if (rowTiles.length < state.level) return r
            }
        }
    }

    const getEmptyCol = (tiles: TileType[]) => {
        if (tiles) {
            for (let c = 0; c < state.level; c++) {
                const colTiles = tiles.filter(t => t.col === c)
                if (colTiles.length < state.level) return c
            }
        }
    }

    const getEmptySpace = (tiles: TileType[]) => {
        const col = getEmptyCol(tiles)
        const row = getEmptyRow(tiles)
        return { col, row } as EmptyPosition
    }

    // ------------------ Tiles ------------------

    const initTiles = () => {
        const initialTiles: TileType[] = []
        let id = 0
        for (let row = 0; row < state.level; row++) {
            for (let col = 0; col < state.level; col++) {
                initialTiles.push({ id, row, col, direction: Direction.NONE })
                id++
            }
        }

        initialTiles.pop()
        setTiles(initialTiles)
    }

    const getDragDirection = (tile: TileType, emptySpace: EmptyPosition) => {
        let direction = Direction.NONE
        if (emptySpace && tile) {
            const { col, row } = emptySpace
            if (tile.col === col) {
                direction = tile.row < row ? Direction.DOWN : Direction.UP
            } else if (tile.row === row) {
                direction = tile.col < col ? Direction.RIGHT : Direction.LEFT
            }
        }
        return direction
    }

    const setTiles = (payload: TileType[]) => {
        const emptySpace = getEmptySpace(payload)
        const tilesWithDirection = payload.map((tile) => {
            const directionalTile = {
                ...tile,
                direction: getDragDirection(tile, emptySpace as EmptyPosition),
            }
            return directionalTile
        })
        dispatch({ type: 'SET_TILES', payload: tilesWithDirection })
        if (state.status === GameStatus.START) setStatus(GameStatus.PLAYING)
    }

    const shuffle = () => {
        let tiles = [...state.tiles]
        const moves = state.level * state.level * 10

        for (let i = 0; i < moves; i++) {
            const emptySpace = getEmptySpace(tiles)
            const { col, row } = emptySpace

            const movableTiles = tiles.filter(tile => {
                if (tile.col === col && Math.abs(tile.row - row) === 1) return true
                if (tile.row === row && Math.abs(tile.col - col) === 1) return true
                return false
            })

            if (movableTiles.length > 0) {
                const randomTile = movableTiles[Math.floor(Math.random() * movableTiles.length)]

                tiles = tiles.map(tile => {
                    if (tile.id === randomTile.id) {
                        return { ...tile, col, row }
                    }
                    return tile
                })
            }
        }

        setTiles(tiles)
    }

    const setStatus = (payload: GameStatus) => {
        dispatch({ type: 'SET_STATUS', payload })
    }

    // ------------------ Ticker ------------------

    const tick = () => dispatch({ type: 'TICK' })

    const startTicker = () => {
        if (!tickerRef.current) {
            tickerRef.current = setInterval(tick, 1000)
            setTicking(true)
        }
    }

    const stopTicker = () => {
        if (tickerRef.current) {
            clearInterval(tickerRef.current)
            tickerRef.current = null
            setTicking(false)
        }
    }

    const resetTicks = () => {
        dispatch({ type: 'RESET_TICKS' })
    }

    useEffect(() => {
        return () => {
            if (tickerRef.current) clearInterval(tickerRef.current)
        }
    }, [])

    const actions = useMemo(() => ({
        clearScores,
        getSpace: getEmptySpace,
        setStatus,
        setTiles,
        tick,
        startTicker,
        stopTicker,
        resetTicks,
    }), [])

    return (
        <TileContext.Provider
            value={{
                ...state,
                ...actions,
                scores,
                ticking,
                time: formattedTime,
            }}
        >
            {children}
      </TileContext.Provider>
    )
}

export const useTiles = () => {
    const context = useContext(TileContext)
    if (!context) {
        throw new Error('useTiles must be used within a TileProvider')
    }
    return context
}
