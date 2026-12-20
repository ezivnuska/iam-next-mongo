// app/api/cron/auto-approve/route.ts
// GET — auto-approve completion submissions whose review window has elapsed.
// Call this on a schedule (e.g. every 10 minutes via cron or PM2).
// Protect with CRON_SECRET env var to prevent unauthenticated calls.

import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { connectToDatabase } from '@/app/lib/mongoose'
import { serializeCompletion, serializeIssue, type LeanDoc } from '@/app/lib/mobile/serializers'
import { settleIssue } from '@/app/lib/mobile/settleIssue'
import { getIssueAudienceIds, emitIssueCompletionReviewed } from '@/app/lib/socket/emit'
import { USER_WITH_AVATAR_POPULATE, APPLICANT_FULL_POPULATE } from '@iam/db'
import Issue from '@/app/lib/models/issue'
import Completion from '@/app/lib/models/completion'
import Applicant from '@/app/lib/models/applicant'
import Pledge from '@/app/lib/models/pledge'
import '@/app/lib/models/image'
import '@/app/lib/models/user'

export const GET = async (req: NextRequest) => {
  const secret = req.headers.get('x-cron-secret')
  const expected = process.env.CRON_SECRET
  const isValid = secret && expected &&
    secret.length === expected.length &&
    timingSafeEqual(Buffer.from(secret), Buffer.from(expected))
  if (!isValid)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    await connectToDatabase()

    const now = new Date()
    const expired = await Completion.find({
      status: 'pending',
      autoApproveAt: { $lte: now },
    }).lean() as Array<Record<string, unknown>>

    if (expired.length === 0) return NextResponse.json({ approved: 0 })

    let approved = 0

    await Promise.allSettled(expired.map(async (expiredCompletion) => {
      const issueId = (expiredCompletion.issueId as { toString(): string }).toString()
      try {
        const claimed = await Completion.findOneAndUpdate(
          { _id: expiredCompletion._id, status: 'pending' },
          { $set: { status: 'approved' } }
        )
        if (!claimed) return

        // Settle before marking issue resolved — if settlement fails, roll back so the
        // cron retries on the next run rather than leaving workers unpaid.
        try {
          await settleIssue(issueId)
        } catch (err) {
          console.error('[cron/auto-approve] settleIssue failed, rolling back completion:', issueId, err)
          await Completion.findByIdAndUpdate(expiredCompletion._id, { $set: { status: 'pending' } })
          return
        }

        await Issue.findByIdAndUpdate(issueId, { status: 'completed', completionStatus: 'approved' })

        const updatedCompletion = await Completion.findById(expiredCompletion._id)
          .populate('images')
          .populate({ path: 'workerUserId', select: '_id username avatar', populate: { path: 'avatar', select: '_id variants' } })
          .lean()

        const updatedIssue = await Issue.findById(issueId)
          .populate({ path: 'author', select: '_id username avatar', populate: { path: 'avatar', select: '_id variants' } })
          .populate('images')
          .lean()

        const [pledges, applicants] = await Promise.all([
          Pledge.find({ issueId }).populate(USER_WITH_AVATAR_POPULATE).lean(),
          Applicant.find({ issueId }).populate(APPLICANT_FULL_POPULATE).lean(),
        ])

        if (!updatedCompletion || !updatedIssue) return

        const serializedCompletion = { ...serializeCompletion(updatedCompletion as unknown as LeanDoc, issueId), issueId }
        const serializedIssue = serializeIssue({ ...(updatedIssue as unknown as LeanDoc), pledged: pledges, applicants })

        const workerUserId = expiredCompletion.workerUserId?.toString()

        getIssueAudienceIds(issueId, ...(workerUserId ? [workerUserId] : [])).then((audience) =>
          emitIssueCompletionReviewed({ issueId, completion: serializedCompletion as any, issue: serializedIssue as any }, audience)
        ).catch((err: unknown) => console.warn('[socket]', err instanceof Error ? err.message : err))

        approved++
      } catch (err) {
        console.error('[cron/auto-approve] failed for issue', issueId, err)
      }
    }))

    return NextResponse.json({ approved })
  } catch (err) {
    console.error('[cron/auto-approve]', err)
    return NextResponse.json({ error: 'Auto-approve job failed' }, { status: 500 })
  }
}
