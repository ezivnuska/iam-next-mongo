// app/api/tiles/scores/route.ts

import { NextResponse } from 'next/server'
import { withAuth } from '@/app/games/lib/api/with-auth'
import { withRateLimit, RATE_LIMITS } from '@/app/lib/api/rate-limiter'
import { UserRole } from '@/app/lib/definitions/user'

export const GET = withRateLimit(RATE_LIMITS.READ, async () => {
    try {
        const { connectToDatabase } = await import('@/app/lib/mongoose')
        await connectToDatabase()

        const { default: TileScoreModel } = await import('@/app/lib/models/tile-score')
        const { default: UserModel } = await import('@/app/lib/models/user')
        await import('@/app/lib/models/image') // register Image schema for populate

        const rawScores = await TileScoreModel.aggregate([
            {
                $addFields: {
                    scoreSeconds: {
                        $let: {
                            vars: {
                                parts: {
                                    $map: {
                                        input: { $split: ['$score', ':'] },
                                        as: 'p',
                                        in: { $toInt: '$$p' },
                                    },
                                },
                            },
                            in: {
                                $add: [
                                    { $multiply: [{ $arrayElemAt: ['$$parts', 0] }, 60] },
                                    { $arrayElemAt: ['$$parts', 1] },
                                ],
                            },
                        },
                    },
                },
            },
            { $sort: { scoreSeconds: 1 } },
            { $limit: 100 },
        ])

        if (rawScores.length === 0) {
            return NextResponse.json({ scores: [] })
        }

        const userIds = [...new Set(rawScores.map((s: any) => s.userId))]
        const users = await UserModel.find({ _id: { $in: userIds } })
            .populate('avatar')
            .lean()

        const userMap = new Map(users.map(u => [u._id.toString(), u]))

        const scores = rawScores
            .map((s: any) => {
                const user = userMap.get(s.userId)
                if (!user) return null
                return {
                    _id: s._id.toString(),
                    score: s.score,
                    createdAt: s.createdAt.toISOString(),
                    user: {
                        id: s.userId,
                        username: s.username,
                        avatar: (user as any).avatar ?? null,
                    },
                }
            })
            .filter((s): s is NonNullable<typeof s> => s !== null)

        return NextResponse.json({ scores })
    } catch (error) {
        console.error('Error fetching tile scores:', error)
        return NextResponse.json(
            { error: 'Failed to fetch scores' },
            { status: 500 }
        )
    }
})

export const POST = withRateLimit(RATE_LIMITS.GAME_ACTION, withAuth(async (request, _context, user) => {
    try {
        const { score } = await request.json()
        if (!score || typeof score !== 'string') {
            return Response.json({ error: 'score is required' }, { status: 400 })
        }
        if (!/^\d{1,2}:\d{2}$/.test(score)) {
            return Response.json({ error: 'score must be in MM:SS format' }, { status: 400 })
        }

        const { connectToDatabase } = await import('@/app/lib/mongoose')
        await connectToDatabase()

        const { default: TileScoreModel } = await import('@/app/lib/models/tile-score')

        const newScore = await TileScoreModel.create({
            userId: user.id,
            username: user.username,
            score,
        })

        return Response.json({
            score: {
                _id: newScore._id.toString(),
                score: newScore.score,
                createdAt: newScore.createdAt.toISOString(),
                user: {
                    id: user.id,
                    username: user.username,
                    avatar: null,
                },
            }
        })
    } catch (error) {
        console.error('Error saving tile score:', error)
        return Response.json(
            { error: 'Failed to save score' },
            { status: 500 }
        )
    }
}))

export const DELETE = withRateLimit(RATE_LIMITS.DESTRUCTIVE, withAuth(async (_request, _context, user) => {
    if (user.role !== UserRole.Admin) {
        return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    try {
        const { connectToDatabase } = await import('@/app/lib/mongoose')
        await connectToDatabase()

        const { default: TileScoreModel } = await import('@/app/lib/models/tile-score')
        await TileScoreModel.deleteMany({})

        return Response.json({ success: true })
    } catch (error) {
        console.error('Error clearing tile scores:', error)
        return Response.json(
            { error: 'Failed to clear scores' },
            { status: 500 }
        )
    }
}))
