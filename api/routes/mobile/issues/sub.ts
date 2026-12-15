// api/routes/mobile/issues/sub.ts
// Sub-routes for a single issue: applicants, pledges, commission, reports, images, flag, complete

import { Hono } from 'hono'
import mongoose from 'mongoose'
import sharp from 'sharp'
import { authMiddleware, TokenPayload } from '../../../middleware/auth'
import { connectToDatabase } from '@/app/lib/mongoose'
import {
  serializeIssue,
  serializeCompletion,
  serializeApplicant,
  serializePledge,
  type LeanDoc,
} from '@/app/lib/mobile/serializers'
import { isValidObjectId } from '@iam/shared-types'
import { USER_WITH_AVATAR_POPULATE, APPLICANT_FULL_POPULATE } from '@iam/db'
import { calculateApprovalRate } from '@/app/lib/utils/ratingUtils'
import { midnightFollowingDay } from '@/app/lib/mobile/deadlines'
import { settleIssue } from '@/app/lib/mobile/settleIssue'
import { createPledgeWithPaymentIntent } from '@/app/lib/mobile/createPledge'
import { deleteIssueWithCleanup } from '@/app/lib/mobile/deleteIssue'
import { releasePledgeHolds } from '@/app/lib/mobile/pledgePayments'
import { tryAutoAccept } from '../../../lib/autoAccept'
import { holdPledges } from '@/app/lib/mobile/pledgePayments'
import {
  emitIssueApplicantAdded,
  emitIssueApplicantRemoved,
  emitIssueApplicantAccepted,
  emitIssueCompletionSubmitted,
  emitIssueCompletionReviewed,
  emitIssueReviewSubmitted,
  emitIssuePledgeAdded,
  emitIssuePledgeRemoved,
} from '../../../lib/socketEmit'
import Issue from '@/app/lib/models/issue'
import Completion from '@/app/lib/models/completion'
import Applicant from '@/app/lib/models/applicant'
import Pledge from '@/app/lib/models/pledge'
import Rating from '@/app/lib/models/rating'
import Fee from '@/app/lib/models/fee'
import ImageModel from '@/app/lib/models/image'
import stripe from '@/app/lib/stripe'
import { deleteS3File, uploadImageVariants } from '@/app/lib/aws/s3'
import { sendPushToUsers } from '@/app/lib/mobile/sendPush'
import UserModel from '@/app/lib/models/user'

const sub = new Hono<{ Variables: { token: TokenPayload } }>()

// ─── Applicants ─────────────────────────────────────────────────────────────

sub.post('/api/mobile/issues/:id/applicants', authMiddleware, async (c) => {
  const token = c.get('token')
  const id = c.req.param('id')
  if (!isValidObjectId(id)) return c.json({ error: 'Invalid issue ID' }, 400)

  try {
    await connectToDatabase()
    const body = await c.req.json().catch(() => ({}))
    const rawRate = body.rate
    const rate = typeof rawRate === 'number' && Number.isFinite(rawRate) && rawRate > 0 && rawRate <= 10000 ? rawRate : undefined
    const acceptPledge = body.acceptPledge === true

    const issue = await Issue.findById(id).lean()
    if (!issue) return c.json({ error: 'Issue not found' }, 404)

    const [existing, pledge] = await Promise.all([
      Applicant.findOne({ userId: token.id, issueId: id }).lean(),
      Pledge.findOne({ issueId: id, userId: token.id }).lean(),
    ])
    if (existing) return c.json({ error: 'Already applied to this issue' }, 409)
    if (pledge) return c.json({ error: 'Contributors cannot place a bid on an issue they have funded' }, 403)

    const applicant = await Applicant.create({ userId: token.id, issueId: id, rate })

    // acceptPledge: accept immediately if sole applicant, otherwise join the queue.
    // Atomically claim the issue slot first to prevent a double-accept race where
    // two concurrent requests both pass the "no other applicants" check.
    if (acceptPledge) {
      const otherApplicants = await Applicant.exists({ issueId: id, _id: { $ne: applicant._id }, status: 'pending' })
      if (!otherApplicants) {
        const claimed = await Issue.findOneAndUpdate(
          { _id: id, $or: [{ acceptedApplicantId: null }, { acceptedApplicantId: { $exists: false } }] },
          { acceptedApplicantId: applicant._id }
        )
        if (claimed) {
          const accepted = await Applicant.findByIdAndUpdate(
            applicant._id,
            { status: 'accepted', acceptedAt: new Date(), completionDeadline: midnightFollowingDay() },
            { new: true },
          ).populate(APPLICANT_FULL_POPULATE)
          holdPledges(id).catch((err) => console.error('[acceptPledge] holdPledges failed:', err))
          const serialized = serializeApplicant(accepted!.toObject() as unknown as LeanDoc)
          emitIssueApplicantAccepted({ issueId: id, applicant: serialized })
            .catch((err: any) => console.warn('[socket]', err?.message ?? err))
          return c.json({ applicant: serialized }, 201)
        }
        // Slot already claimed by a concurrent request — fall through to regular queue
      }
    }

    if (rate != null) {
      const winner = await tryAutoAccept(id, [applicant._id])
      if (winner) {
        emitIssueApplicantAccepted({ issueId: id, applicant: winner })
          .catch((err: any) => console.warn('[socket]', err?.message ?? err))
        return c.json({ applicant: winner }, 201)
      }
    }

    await applicant.populate(APPLICANT_FULL_POPULATE)
    const serialized = serializeApplicant(applicant.toObject() as unknown as LeanDoc)
    emitIssueApplicantAdded({ issueId: id, applicant: serialized })
      .catch((err: any) => console.warn('[socket]', err?.message ?? err))
    return c.json({ applicant: serialized }, 201)
  } catch (err: any) {
    if (err.code === 11000) return c.json({ error: 'Already applied to this issue' }, 409)
    console.error('[mobile/issues/applicants POST]', err)
    return c.json({ error: 'Failed to apply' }, 500)
  }
})

sub.patch('/api/mobile/issues/:id/applicants', authMiddleware, async (c) => {
  const token = c.get('token')
  const id = c.req.param('id')
  if (!isValidObjectId(id)) return c.json({ error: 'Invalid issue ID' }, 400)

  try {
    const { rate } = await c.req.json()
    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0 || rate > 10000)
      return c.json({ error: 'Rate must be a number between 0 and 10,000' }, 400)

    await connectToDatabase()
    const applicant = await Applicant.findOneAndUpdate(
      { userId: token.id, issueId: id, status: 'pending' },
      { $set: { rate } },
      { new: true }
    )
    if (!applicant) return c.json({ error: 'Active application not found' }, 404)

    const winner = await tryAutoAccept(id, [applicant._id])
    if (winner) {
      emitIssueApplicantAccepted({ issueId: id, applicant: winner })
        .catch((err: any) => console.warn('[socket]', err?.message ?? err))
      return c.json({ applicant: winner })
    }

    await applicant.populate(APPLICANT_FULL_POPULATE)
    const serialized = serializeApplicant(applicant.toObject() as unknown as LeanDoc)
    emitIssueApplicantAdded({ issueId: id, applicant: serialized })
      .catch((err: any) => console.warn('[socket]', err?.message ?? err))
    return c.json({ applicant: serialized })
  } catch (err) {
    console.error('[mobile/issues/applicants PATCH]', err)
    return c.json({ error: 'Failed to update bid' }, 500)
  }
})

sub.delete('/api/mobile/issues/:id/applicants', authMiddleware, async (c) => {
  const token = c.get('token')
  const id = c.req.param('id')
  if (!isValidObjectId(id)) return c.json({ error: 'Invalid issue ID' }, 400)

  try {
    await connectToDatabase()
    const result = await Applicant.findOneAndDelete({ userId: token.id, issueId: id })
    if (!result) return c.json({ error: 'Application not found' }, 404)

    const applicantId = result._id.toString()
    emitIssueApplicantRemoved({ issueId: id, applicantId })
      .catch((err: any) => console.warn('[socket]', err?.message ?? err))
    return c.json({ ok: true })
  } catch (err) {
    console.error('[mobile/issues/applicants DELETE]', err)
    return c.json({ error: 'Failed to withdraw application' }, 500)
  }
})

// DELETE /api/mobile/issues/:id/applicants/:applicantId — author denies specific applicant
sub.delete('/api/mobile/issues/:id/applicants/:applicantId', authMiddleware, async (c) => {
  const token = c.get('token')
  const issueId = c.req.param('id')
  const applicantId = c.req.param('applicantId')
  if (!isValidObjectId(issueId)) return c.json({ error: 'Invalid issue ID' }, 400)
  if (!isValidObjectId(applicantId)) return c.json({ error: 'Invalid applicant ID' }, 400)

  try {
    await connectToDatabase()
    const issue = await Issue.findById(issueId, { author: 1 }).lean() as any
    if (!issue) return c.json({ error: 'Issue not found' }, 404)
    if (issue.author.toString() !== token.id)
      return c.json({ error: 'Only the author can deny applicants' }, 403)

    const applicant = await Applicant.findOneAndDelete({ _id: applicantId, issueId, status: 'pending' })
    if (!applicant) return c.json({ error: 'Applicant not found or already accepted' }, 404)

    emitIssueApplicantRemoved({ issueId, applicantId })
      .catch((err: any) => console.warn('[socket]', err?.message ?? err))
    return c.json({ ok: true })
  } catch (err) {
    console.error('[mobile/issues/applicants/:applicantId DELETE]', err)
    return c.json({ error: 'Failed to deny applicant' }, 500)
  }
})

// ─── Pledges ────────────────────────────────────────────────────────────────

sub.post('/api/mobile/issues/:id/pledges', authMiddleware, async (c) => {
  const token = c.get('token')
  const id = c.req.param('id')
  if (!isValidObjectId(id)) return c.json({ error: 'Invalid issue ID' }, 400)

  try {
    const body = await c.req.json()
    const { amount, applicantId, rescindIfLost, anonymous } = body

    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount > 10000)
      return c.json({ error: 'Amount must be a number between 0 and 10,000' }, 400)

    if (applicantId && !isValidObjectId(applicantId))
      return c.json({ error: 'Invalid applicant ID' }, 400)

    await connectToDatabase()

    const issue = await Issue.findById(id).lean() as any
    if (!issue) return c.json({ error: 'Issue not found' }, 404)

    if (applicantId) {
      const target = await Applicant.findOne({ _id: applicantId, issueId: id }).lean() as any
      if (!target) return c.json({ error: 'Applicant not found' }, 404)
      if (target.userId.toString() === token.id)
        return c.json({ error: 'You cannot pledge to your own bid' }, 403)
    }

    const pledge = await createPledgeWithPaymentIntent(token.id, id, amount)
    if (applicantId) pledge.applicantId = applicantId
    pledge.rescindIfLost = rescindIfLost === true
    pledge.anonymous = anonymous === true
    await pledge.save()
    await pledge.populate(USER_WITH_AVATAR_POPULATE)

    const serialized = serializePledge(pledge.toObject() as unknown as LeanDoc)
    emitIssuePledgeAdded({ issueId: id, actorId: token.id, pledge: serialized })
      .catch((err: any) => console.warn('[socket]', err?.message ?? err))

    const authorId = issue.author.toString()
    if (authorId !== token.id) {
      sendPushToUsers([authorId], 'New pledge', `$${serialized.amount} pledged to your issue.`, { issueId: id })
        .catch((err: any) => console.warn('[push]', err?.message ?? err))
    }

    // Check all pending bidders — pledge may have tipped the funding threshold.
    // tryAutoAccept handles loser directed-pledge cleanup internally.
    const winner = await tryAutoAccept(id)
    if (winner) {
      emitIssueApplicantAccepted({ issueId: id, applicant: winner })
        .catch((err: any) => console.warn('[socket]', err?.message ?? err))
      sendPushToUsers([winner.userId], 'Offer matched', "Head to the site — you're on the job.", { issueId: id })
        .catch((err: any) => console.warn('[push]', err?.message ?? err))
    }

    return c.json({ pledge: serialized }, 201)
  } catch (err: any) {
    if (err.code === 'NO_PAYMENT_METHOD')
      return c.json({ error: err.message, code: 'NO_PAYMENT_METHOD' }, 402)
    console.error('[mobile/issues/pledges POST]', err)
    return c.json({ error: 'Failed to create pledge' }, 500)
  }
})

sub.delete('/api/mobile/issues/:id/pledges/:pledgeId', authMiddleware, async (c) => {
  const token = c.get('token')
  const pledgeId = c.req.param('pledgeId')
  if (!isValidObjectId(pledgeId)) return c.json({ error: 'Invalid pledge ID' }, 400)

  try {
    await connectToDatabase()
    const pledge = await Pledge.findById(pledgeId)
    if (!pledge) return c.json({ error: 'Pledge not found' }, 404)
    if (pledge.userId.toString() !== token.id) return c.json({ error: 'Forbidden' }, 403)

    const acceptedApplicant = await Applicant.findOne({ issueId: pledge.issueId, status: 'accepted' }, '_id').lean()
    if (acceptedApplicant)
      return c.json({ error: 'A worker has been accepted — your pledge cannot be removed' }, 409)

    const issueId = pledge.issueId.toString()
    await pledge.deleteOne()

    emitIssuePledgeRemoved({ issueId, actorId: token.id, pledgeId })
      .catch((err: any) => console.warn('[socket]', err?.message ?? err))
    return c.json({ ok: true })
  } catch (err) {
    console.error('[mobile/issues/pledges DELETE]', err)
    return c.json({ error: 'Failed to delete pledge' }, 500)
  }
})

// ─── Reports ────────────────────────────────────────────────────────────────

sub.post('/api/mobile/issues/:id/reports', authMiddleware, async (c) => {
  const token = c.get('token')
  const id = c.req.param('id')
  if (!isValidObjectId(id)) return c.json({ error: 'Invalid issue ID' }, 400)

  try {
    const { imageId, content } = await c.req.json()

    if (imageId !== undefined && imageId !== null && !isValidObjectId(imageId))
      return c.json({ error: 'Invalid image ID' }, 400)

    if (content && content.length > 1000)
      return c.json({ error: 'Report content must be 1000 characters or less' }, 400)

    await connectToDatabase()
    const issue = await Issue.findById(id)
    if (!issue) return c.json({ error: 'Issue not found' }, 404)
    if (issue.status !== 'open') return c.json({ error: 'Issue is not open' }, 409)

    issue.reports = issue.reports ?? []
    if (issue.reports.some((r: any) => r.userId.toString() === token.id))
      return c.json({ error: 'Already reported' }, 409)

    issue.reports.push({
      userId: token.id,
      ...(imageId ? { imageId } : {}),
      ...(content?.trim() ? { content: content.trim() } : {}),
    } as any)

    await issue.save()
    await issue.populate([
      { path: 'author', select: '_id username avatar', populate: { path: 'avatar', select: '_id variants' } },
      { path: 'images' },
      { path: 'reports.userId', select: '_id username avatar', populate: { path: 'avatar', select: '_id variants' } },
      { path: 'reports.imageId', select: '_id variants' },
    ])

    const [pledges, applicants] = await Promise.all([
      Pledge.find({ issueId: id }).populate(USER_WITH_AVATAR_POPULATE).lean(),
      Applicant.find({ issueId: id }).populate(APPLICANT_FULL_POPULATE).lean(),
    ])

    return c.json({ issue: serializeIssue({ ...issue.toObject(), pledged: pledges, applicants } as unknown as LeanDoc) })
  } catch (err) {
    console.error('[mobile/issues/reports POST]', err)
    return c.json({ error: 'Failed to add report' }, 500)
  }
})

// ─── Upload image for an issue (author or accepted applicant) ────────────────

sub.post('/api/mobile/issues/:id/images', authMiddleware, async (c) => {
  const token = c.get('token')
  const id = c.req.param('id')
  if (!isValidObjectId(id)) return c.json({ error: 'Invalid issue ID' }, 400)

  try {
    const formData = await c.req.formData()
    const file = formData.get('file') as File | null
    if (!file) return c.json({ error: 'No file provided' }, 400)

    const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
    if (!allowedMimeTypes.includes(file.type)) return c.json({ error: 'Invalid file type' }, 400)

    const extension = file.name.split('.').pop()?.toLowerCase()
    const allowedExtensions = ['jpg', 'jpeg', 'png', 'gif', 'webp']
    if (!extension || !allowedExtensions.includes(extension))
      return c.json({ error: 'Invalid file extension' }, 400)

    if (file.size > 10 * 1024 * 1024) return c.json({ error: 'File exceeds 10MB limit' }, 400)

    const buffer = Buffer.from(await file.arrayBuffer())
    try {
      const meta = await sharp(buffer).metadata()
      if (!meta.format || !['jpeg', 'png', 'gif', 'webp'].includes(meta.format))
        return c.json({ error: 'Invalid image format' }, 400)
    } catch {
      return c.json({ error: 'File is not a valid image' }, 400)
    }

    await connectToDatabase()
    const issue = await Issue.findById(id, { author: 1 }).lean() as any
    if (!issue) return c.json({ error: 'Issue not found' }, 404)

    const isAuthor = issue.author.toString() === token.id
    if (!isAuthor) {
      const isAccepted = await Applicant.exists({ issueId: id, userId: token.id, status: 'accepted' })
      if (!isAccepted) return c.json({ error: 'Forbidden' }, 403)
    }

    const userDoc = await UserModel.findById(token.id, 'username').lean() as any
    if (!userDoc) return c.json({ error: 'User not found' }, 404)
    const username = userDoc.username as string

    const variants = await uploadImageVariants(buffer, extension, username)
    const newImage = await ImageModel.create({ userId: token.id, issueId: id, username, alt: file.name, variants, likes: [] })
    return c.json({
      image: {
        id: newImage._id.toString(),
        userId: token.id,
        username,
        alt: file.name,
        variants,
        likes: [],
        likedByCurrentUser: false,
        createdAt: (newImage as any).createdAt?.toISOString() ?? new Date().toISOString(),
      },
    }, 201)
  } catch (err) {
    console.error('[mobile/issues/:id/images POST]', err)
    return c.json({ error: 'Upload failed' }, 500)
  }
})

// ─── Flag ────────────────────────────────────────────────────────────────────

sub.post('/api/mobile/issues/:id/flag', authMiddleware, async (c) => {
  const token = c.get('token')
  const id = c.req.param('id')
  if (!isValidObjectId(id)) return c.json({ error: 'Invalid issue ID' }, 400)

  try {
    await connectToDatabase()
    const issue = await Issue.findOneAndUpdate(
      { _id: id, flaggedBy: { $ne: token.id } },
      { flagged: true, $addToSet: { flaggedBy: token.id } },
      { new: true }
    ).lean()
    if (!issue) return c.json({ error: 'Already flagged or not found' }, 409)
    return c.json({ ok: true })
  } catch (err) {
    console.error('[mobile/issues/flag POST]', err)
    return c.json({ error: 'Failed to flag issue' }, 500)
  }
})

sub.patch('/api/mobile/issues/:id/flag', authMiddleware, async (c) => {
  const token = c.get('token')
  const id = c.req.param('id')
  if (!isValidObjectId(id)) return c.json({ error: 'Invalid issue ID' }, 400)
  if (token.role !== 'admin') return c.json({ error: 'Forbidden' }, 403)

  const { action } = await c.req.json()
  if (action !== 'approve' && action !== 'dismiss')
    return c.json({ error: 'Action must be "approve" or "dismiss"' }, 400)

  try {
    await connectToDatabase()
    if (action === 'approve') {
      await deleteIssueWithCleanup(id, true)
    } else {
      await Issue.findByIdAndUpdate(id, { flagged: false })
    }
    return c.json({ ok: true })
  } catch (err) {
    console.error('[mobile/issues/flag PATCH]', err)
    return c.json({ error: 'Failed to review flag' }, 500)
  }
})

// ─── Commission (completion) ─────────────────────────────────────────────────

sub.get('/api/mobile/issues/:id/commission', authMiddleware, async (c) => {
  const token = c.get('token')
  const issueId = c.req.param('id')
  if (!isValidObjectId(issueId)) return c.json({ error: 'Invalid issue ID' }, 400)

  try {
    await connectToDatabase()
    const completion = await Completion.findOne({ issueId, status: { $in: ['pending', 'worker_decision'] } })
      .populate('images')
      .populate({ path: 'workerUserId', select: '_id username avatar', populate: { path: 'avatar', select: '_id variants' } })
      .lean() as any

    const commissionId = completion?._id ?? null
    let myVote: 'approve' | 'deny' | null = null
    if (commissionId) {
      const myDoc = await Rating.findOne({ commissionId, raterId: token.id }).lean() as any
      myVote = myDoc?.vote ?? null
    }

    return c.json({
      completion: completion ? serializeCompletion(completion, issueId) : null,
      myVote,
    })
  } catch (err) {
    console.error('[mobile/issues/commission GET]', err)
    return c.json({ error: 'Failed to fetch completion' }, 500)
  }
})

sub.post('/api/mobile/issues/:id/commission', authMiddleware, async (c) => {
  const token = c.get('token')
  const issueId = c.req.param('id')
  if (!isValidObjectId(issueId)) return c.json({ error: 'Invalid issue ID' }, 400)

  const { imageIds } = await c.req.json()
  if (!Array.isArray(imageIds) || imageIds.length === 0)
    return c.json({ error: 'At least one image is required' }, 400)
  if (imageIds.some((id: any) => !isValidObjectId(id)))
    return c.json({ error: 'Invalid image ID' }, 400)

  try {
    await connectToDatabase()
    const applicant = await Applicant.findOne({ issueId, userId: token.id, status: 'accepted' }).lean()
    if (!applicant)
      return c.json({ error: 'Only the accepted applicant can submit completion evidence' }, 403)

    const ownedImages = await ImageModel.find({ _id: { $in: imageIds }, userId: token.id }, '_id').lean()
    if (ownedImages.length !== imageIds.length)
      return c.json({ error: 'One or more images not found or not owned by you' }, 403)

    const issue = await Issue.findById(issueId).lean() as any
    if (!issue) return c.json({ error: 'Issue not found' }, 404)

    const autoApproveAt = new Date(Date.now() + 48 * 60 * 60 * 1000)
    const newCompletion = await Completion.create({
      issueId,
      workerUserId: token.id,
      images: imageIds,
      reviews: [],
      status: 'pending',
      autoApproveAt,
    })
    await Issue.findByIdAndUpdate(issueId, { completionStatus: 'pending' })

    await newCompletion.populate('images')
    await newCompletion.populate({ path: 'workerUserId', select: '_id username avatar', populate: { path: 'avatar', select: '_id variants' } })

    const serialized = serializeCompletion(newCompletion.toObject() as unknown as LeanDoc, issueId)
    emitIssueCompletionSubmitted({ issueId, completion: serialized })
      .catch((err: any) => console.warn('[socket]', err?.message ?? err))
    ;(async () => {
      const pledges = await Pledge.find({ issueId }, { userId: 1 }).lean() as any[]
      const recipientIds = [
        issue.author.toString(),
        ...pledges.map((p: any) => p.userId.toString()),
      ].filter((uid) => uid !== token.id)
      const label = issue.title ? `"${issue.title}"` : 'Work'
      await sendPushToUsers(
        recipientIds,
        'Work submitted for review',
        `${label} — rate it before auto-approval in 48 hours.`,
        { issueId },
      )
    })().catch((err: any) => console.warn('[push]', err?.message ?? err))
    return c.json({ completion: serialized })
  } catch (err) {
    console.error('[mobile/issues/commission POST]', err)
    return c.json({ error: 'Failed to submit completion' }, 500)
  }
})

// PATCH /api/mobile/issues/:id/commission/start
sub.patch('/api/mobile/issues/:id/commission/start', authMiddleware, async (c) => {
  const token = c.get('token')
  const issueId = c.req.param('id')
  if (!isValidObjectId(issueId)) return c.json({ error: 'Invalid issue ID' }, 400)

  try {
    const body = await c.req.json().catch(() => ({}))
    const imageId = body.imageId && isValidObjectId(body.imageId) ? body.imageId : null

    await connectToDatabase()
    const update: any = { startedAt: new Date() }
    if (imageId) update.startImageId = imageId

    const applicant = await Applicant.findOneAndUpdate(
      { issueId, userId: token.id, status: 'accepted' },
      { $set: update },
      { new: true }
    ).populate(APPLICANT_FULL_POPULATE)
    if (!applicant) return c.json({ error: 'Only the accepted applicant can start work' }, 403)
    const serialized = serializeApplicant(applicant.toObject() as unknown as LeanDoc)
    emitIssueApplicantAccepted({ issueId, applicant: serialized })
      .catch((err: any) => console.warn('[socket]', err?.message ?? err))
    return c.json({ applicant: serialized })
  } catch (err) {
    console.error('[commission/start PATCH]', err)
    return c.json({ error: 'Failed to start commission' }, 500)
  }
})

// PATCH /api/mobile/issues/:id/commission/extend
sub.patch('/api/mobile/issues/:id/commission/extend', authMiddleware, async (c) => {
  const token = c.get('token')
  const issueId = c.req.param('id')
  if (!isValidObjectId(issueId)) return c.json({ error: 'Invalid issue ID' }, 400)

  try {
    await connectToDatabase()
    const issue = await Issue.findById(issueId).lean() as any
    if (!issue) return c.json({ error: 'Issue not found' }, 404)
    if (issue.author.toString() !== token.id)
      return c.json({ error: 'Only the author can extend the deadline' }, 403)

    const applicant = await Applicant.findOne({ issueId, status: 'accepted' }).populate(APPLICANT_FULL_POPULATE)
    if (!applicant) return c.json({ error: 'No accepted applicant found' }, 404)

    applicant.completionDeadline = midnightFollowingDay()
    await applicant.save()

    const serialized = serializeApplicant(applicant.toObject() as unknown as LeanDoc)
    emitIssueApplicantAccepted({ issueId, applicant: serialized })
      .catch((err: any) => console.warn('[socket]', err?.message ?? err))
    return c.json({ applicant: serialized })
  } catch (err) {
    console.error('[commission/extend PATCH]', err)
    return c.json({ error: 'Failed to extend deadline' }, 500)
  }
})

// POST /api/mobile/issues/:id/commission/cancel — accepted worker cancels their own contract
sub.post('/api/mobile/issues/:id/commission/cancel', authMiddleware, async (c) => {
  const token = c.get('token')
  const issueId = c.req.param('id')
  if (!isValidObjectId(issueId)) return c.json({ error: 'Invalid issue ID' }, 400)

  try {
    await connectToDatabase()

    const current = await Applicant.findOne({ issueId, userId: token.id, status: 'accepted' })
    if (!current) return c.json({ error: 'No accepted contract found for this user' }, 404)

    const applicantId = current._id.toString()
    await Applicant.deleteOne({ _id: current._id })

    const [allPledges, candidates] = await Promise.all([
      Pledge.find({ issueId }).lean() as Promise<any[]>,
      Applicant.find({ issueId, status: 'pending', rate: { $exists: true, $ne: null } })
        .sort({ createdAt: 1 }).lean() as Promise<any[]>,
    ])

    const { selectFundedWinner } = await import('@/app/lib/mobile/fundingUtils')
    const winner = await selectFundedWinner(candidates, allPledges)

    if (!winner) {
      releasePledgeHolds(issueId).catch((err) => console.error('[cancel] releasePledgeHolds failed:', err))
      await Issue.findByIdAndUpdate(issueId, { acceptedApplicantId: null })
      emitIssueApplicantRemoved({ issueId, applicantId })
        .catch((err: any) => console.warn('[socket]', err?.message ?? err))
      return c.json({ applicantId, nextApplicant: null })
    }

    const [nextApplicant] = await Promise.all([
      Applicant.findByIdAndUpdate(
        winner._id,
        { status: 'accepted', acceptedAt: new Date(), completionDeadline: midnightFollowingDay() },
        { new: true }
      ).populate(APPLICANT_FULL_POPULATE),
      Issue.findByIdAndUpdate(issueId, { acceptedApplicantId: winner._id }),
    ])

    const nextSerialized = serializeApplicant(nextApplicant!.toObject() as unknown as LeanDoc)
    holdPledges(issueId).catch((err) => console.error('[cancel] holdPledges failed:', err))

    emitIssueApplicantRemoved({ issueId, applicantId })
      .catch((err: any) => console.warn('[socket]', err?.message ?? err))
    emitIssueApplicantAccepted({ issueId, applicant: nextSerialized })
      .catch((err: any) => console.warn('[socket]', err?.message ?? err))

    return c.json({ applicantId, nextApplicant: nextSerialized })
  } catch (err) {
    console.error('[commission/cancel POST]', err)
    return c.json({ error: 'Failed to cancel contract' }, 500)
  }
})

// POST /api/mobile/issues/:id/commission/reassign
sub.post('/api/mobile/issues/:id/commission/reassign', authMiddleware, async (c) => {
  const token = c.get('token')
  const issueId = c.req.param('id')
  if (!isValidObjectId(issueId)) return c.json({ error: 'Invalid issue ID' }, 400)

  try {
    await connectToDatabase()
    const issue = await Issue.findById(issueId).lean() as any
    if (!issue) return c.json({ error: 'Issue not found' }, 404)
    if (issue.author.toString() !== token.id)
      return c.json({ error: 'Only the author can reassign the contract' }, 403)

    const current = await Applicant.findOne({ issueId, status: 'accepted' }).populate(APPLICANT_FULL_POPULATE)
    if (!current) return c.json({ error: 'No accepted applicant to reassign from' }, 404)

    current.status = 'pending'
    current.acceptedAt = undefined
    current.completionDeadline = undefined
    await current.save()

    const releasedSerialized = serializeApplicant(current.toObject() as unknown as LeanDoc)

    const [allPledges, candidates] = await Promise.all([
      Pledge.find({ issueId }).lean() as Promise<any[]>,
      Applicant.find({ issueId, status: 'pending', rate: { $exists: true, $ne: null }, _id: { $ne: current._id } })
        .sort({ createdAt: 1 }).lean() as Promise<any[]>,
    ])

    // Re-use selectFundedWinner directly here since we've already fetched the
    // candidate list and pledges — avoids a second round-trip inside tryAutoAccept.
    const { selectFundedWinner } = await import('@/app/lib/mobile/fundingUtils')
    const winner = await selectFundedWinner(candidates, allPledges)

    if (!winner) {
      await Issue.findByIdAndUpdate(issueId, { acceptedApplicantId: null })
      emitIssueApplicantAdded({ issueId, applicant: releasedSerialized })
        .catch((err: any) => console.warn('[socket]', err?.message ?? err))
      return c.json({ applicant: releasedSerialized, nextApplicant: null })
    }

    const [nextApplicant] = await Promise.all([
      Applicant.findByIdAndUpdate(
        winner._id,
        { status: 'accepted', acceptedAt: new Date(), completionDeadline: midnightFollowingDay() },
        { new: true }
      ).populate(APPLICANT_FULL_POPULATE),
      Issue.findByIdAndUpdate(issueId, { acceptedApplicantId: winner._id }),
    ])

    const nextSerialized = serializeApplicant(nextApplicant!.toObject() as unknown as LeanDoc)

    holdPledges(issueId).catch((err) => console.error('[reassign] holdPledges failed:', err))

    emitIssueApplicantAdded({ issueId, applicant: releasedSerialized })
      .catch((err: any) => console.warn('[socket]', err?.message ?? err))
    emitIssueApplicantAccepted({ issueId, applicant: nextSerialized })
      .catch((err: any) => console.warn('[socket]', err?.message ?? err))

    return c.json({ applicant: releasedSerialized, nextApplicant: nextSerialized })
  } catch (err) {
    console.error('[commission/reassign POST]', err)
    return c.json({ error: 'Failed to reassign contract' }, 500)
  }
})

// POST /api/mobile/issues/:id/commission/rating
sub.post('/api/mobile/issues/:id/commission/rating', authMiddleware, async (c) => {
  const token = c.get('token')
  const issueId = c.req.param('id')
  if (!isValidObjectId(issueId)) return c.json({ error: 'Invalid issue ID' }, 400)

  const body = await c.req.json()
  const { vote, withdrawPledge } = body
  if (vote !== 'approve' && vote !== 'deny')
    return c.json({ error: 'vote must be "approve" or "deny"' }, 400)

  try {
    await connectToDatabase()
    const issue = await Issue.findById(issueId).select('author completionStatus').lean() as any
    if (!issue) return c.json({ error: 'Issue not found' }, 404)
    if (issue.completionStatus !== 'pending') return c.json({ error: 'Completion is not open for review' }, 400)

    const activeCompletion = await Completion.findOne({ issueId, status: 'pending' }).lean() as any
    if (!activeCompletion) return c.json({ error: 'No completion found' }, 404)

    const isAuthor = issue.author.toString() === token.id
    let myPledge: any = null
    if (!isAuthor) {
      myPledge = await Pledge.findOne({ issueId, userId: token.id, withdrawn: { $ne: true } }).lean()
      if (!myPledge) return c.json({ error: 'Only the author or contributors can vote' }, 403)
    }

    const acceptedApplicant = await Applicant.findOne({ issueId, status: 'accepted' }).lean() as any
    if (!acceptedApplicant) return c.json({ error: 'No accepted applicant found' }, 404)

    // Upsert Rating and update completion.reviews
    const commissionId = activeCompletion._id
    await Rating.findOneAndUpdate(
      { commissionId, raterId: token.id },
      { issueId, commissionId, raterId: token.id, workerId: acceptedApplicant.userId, vote },
      { upsert: true }
    )

    // Update existing review vote atomically, or push if not yet reviewed
    const reviewUpdate = await Completion.updateOne(
      { _id: commissionId, 'reviews.userId': token.id },
      { $set: { 'reviews.$.vote': vote } }
    )
    if (reviewUpdate.matchedCount === 0) {
      await Completion.updateOne(
        { _id: commissionId, 'reviews.userId': { $ne: token.id } },
        { $push: { reviews: { userId: token.id, vote } } }
      )
    }

    // Withdraw pledge immediately if requested (contributor deny only)
    if (vote === 'deny' && withdrawPledge === true && myPledge?.stripePaymentIntentId) {
      try {
        const pi = await stripe.paymentIntents.retrieve(myPledge.stripePaymentIntentId)
        if (pi.status === 'requires_capture') {
          await stripe.paymentIntents.cancel(myPledge.stripePaymentIntentId)
        } else if (pi.status === 'succeeded') {
          await stripe.refunds.create({ payment_intent: myPledge.stripePaymentIntentId })
        }
        await Pledge.findByIdAndUpdate(myPledge._id, { withdrawn: true })
      } catch (err: any) {
        console.error('[commission/rating] pledge withdrawal failed:', err?.message ?? err)
      }
    }

    // Determine if all required voters have now voted
    const activePledges = await Pledge.find({ issueId, withdrawn: { $ne: true } }).select('userId').lean() as any[]
    const pledgerIds = activePledges.map((p: any) => p.userId.toString())
    const requiredRaterIds = [...new Set([issue.author.toString(), ...pledgerIds])]
    const allRatings = await Rating.find({ commissionId }).lean() as any[]
    const raterIds = allRatings.map((r: any) => r.raterId.toString())
    const allHaveVoted = requiredRaterIds.every((id) => raterIds.includes(id))

    // If all active pledges are withdrawn and author approved, auto-approve with no payout
    const allPledgesWithdrawn = activePledges.length === 0
    const denialCount = allRatings.filter((r: any) => r.vote === 'deny').length

    let autoDecision: 'approved' | 'worker_decision' | null = null
    if (allHaveVoted || (allPledgesWithdrawn && !isAuthor)) {
      autoDecision = denialCount === 0 ? 'approved' : 'worker_decision'
    }

    // Edge case: all contributors withdrew and there are no approvers left — revert to open
    if (allPledgesWithdrawn && requiredRaterIds.length === 1) {
      // Only the author is left; if they haven't voted yet, just wait
      const authorHasVoted = raterIds.includes(issue.author.toString())
      if (!authorHasVoted) autoDecision = null
    }

    let serializedCompletion: any = null
    let serializedNeed: any = null

    if (autoDecision === 'approved') {
      const claimed = await Completion.findOneAndUpdate(
        { _id: commissionId, status: 'pending' },
        { $set: { status: 'approved' } }
      )
      if (claimed) {
        await Issue.findByIdAndUpdate(issueId, { status: 'completed', completionStatus: 'approved' })
        try { await settleIssue(issueId) } catch (err) {
          console.error('[commission/rating] settleIssue failed:', err)
        }
      }

      const updatedCompletion = await Completion.findById(commissionId)
        .populate('images')
        .populate({ path: 'workerUserId', select: '_id username avatar', populate: { path: 'avatar', select: '_id variants' } })
        .lean() as any
      const updatedIssue = await Issue.findById(issueId)
        .populate({ path: 'author', select: '_id username avatar', populate: { path: 'avatar', select: '_id variants' } })
        .populate('images').lean() as any

      serializedCompletion = serializeCompletion(updatedCompletion, issueId)
      const [p, a] = await Promise.all([
        Pledge.find({ issueId }).populate(USER_WITH_AVATAR_POPULATE).lean(),
        Applicant.find({ issueId }).populate(APPLICANT_FULL_POPULATE).lean(),
      ])
      serializedNeed = serializeIssue({ ...updatedIssue, pledged: p, applicants: a })

      emitIssueCompletionReviewed({ issueId, completion: serializedCompletion, issue: serializedNeed })
        .catch((err: any) => console.warn('[socket]', err?.message ?? err))

      const worker = (serializedNeed.applicants as any[]).find((a: any) => a.status === 'accepted')
      const recipientIds = [
        (serializedNeed.author as any)?.id,
        ...(serializedNeed.pledged as any[]).map((p: any) => p.userId),
        worker?.userId,
      ].filter((uid): uid is string => !!uid)
      sendPushToUsers(recipientIds, 'Work approved', 'Payment has been released — the issue is resolved.', { issueId })
        .catch((err: any) => console.warn('[push]', err?.message ?? err))

    } else if (autoDecision === 'worker_decision') {
      await Completion.findOneAndUpdate(
        { _id: commissionId, status: 'pending' },
        { $set: { status: 'worker_decision' } }
      )
      await Issue.findByIdAndUpdate(issueId, { completionStatus: 'worker_decision' })

      const updatedCompletion = await Completion.findById(commissionId)
        .populate('images')
        .populate({ path: 'workerUserId', select: '_id username avatar', populate: { path: 'avatar', select: '_id variants' } })
        .lean() as any

      serializedCompletion = serializeCompletion(updatedCompletion, issueId)

      emitIssueCompletionReviewed({ issueId, completion: serializedCompletion })
        .catch((err: any) => console.warn('[socket]', err?.message ?? err))

      sendPushToUsers(
        [acceptedApplicant.userId.toString()],
        'Review complete — your decision needed',
        'Some reviewers denied your submission. Choose to accept partial payment or request an extension.',
        { issueId }
      ).catch((err: any) => console.warn('[push]', err?.message ?? err))

    } else {
      emitIssueReviewSubmitted({ issueId, actorId: token.id, userId: token.id, vote })
        .catch((err: any) => console.warn('[socket]', err?.message ?? err))
    }

    return c.json({
      vote,
      ...(serializedCompletion ? { completion: serializedCompletion } : {}),
      ...(serializedNeed ? { issue: serializedNeed } : {}),
    })
  } catch (err: any) {
    console.error('[commission/rating POST]', err)
    return c.json({ error: 'Failed to submit vote' }, 500)
  }
})

// POST /api/mobile/issues/:id/commission/worker-decision
sub.post('/api/mobile/issues/:id/commission/worker-decision', authMiddleware, async (c) => {
  const token = c.get('token')
  const issueId = c.req.param('id')
  if (!isValidObjectId(issueId)) return c.json({ error: 'Invalid issue ID' }, 400)

  const { choice } = await c.req.json()
  if (choice !== 'accept_partial' && choice !== 'extend')
    return c.json({ error: 'choice must be "accept_partial" or "extend"' }, 400)

  try {
    await connectToDatabase()

    const acceptedApplicant = await Applicant.findOne({ issueId, status: 'accepted' }).lean() as any
    if (!acceptedApplicant) return c.json({ error: 'No accepted applicant found' }, 404)
    if (acceptedApplicant.userId.toString() !== token.id)
      return c.json({ error: 'Only the worker can make this decision' }, 403)

    const activeCompletion = await Completion.findOne({ issueId, status: 'worker_decision' })
      .populate('images')
      .populate({ path: 'workerUserId', select: '_id username avatar', populate: { path: 'avatar', select: '_id variants' } })
      .lean() as any
    if (!activeCompletion) return c.json({ error: 'No completion found' }, 404)

    if (choice === 'accept_partial') {
      const approvedVoterIds = new Set(
        activeCompletion.reviews
          .filter((r: any) => r.vote === 'approve')
          .map((r: any) => r.userId.toString())
      )
      const deniedVoterIds = new Set(
        activeCompletion.reviews
          .filter((r: any) => r.vote === 'deny')
          .map((r: any) => r.userId.toString())
      )

      const allPledges = await Pledge.find({ issueId, withdrawn: { $ne: true } }).lean() as any[]
      const applicantUser = await UserModel.findById(acceptedApplicant.userId).lean() as any

      const totalPledged = allPledges.reduce((sum: number, p: any) => sum + (p.amount ?? 0), 0)
      const payoutAmount = allPledges
        .filter((p: any) => !deniedVoterIds.has(p.userId.toString()))
        .reduce((sum: number, p: any) => sum + (p.amount ?? 0), 0)

      // Approved pledges get captured and deleted.
      // Denied pledges whose holders chose "Keep pledge" are preserved — their old Stripe
      // hold is cancelled here and stripePaymentIntentId cleared so holdPledges creates
      // a fresh hold when the next worker is accepted.
      const pledgeIdsToDelete: string[] = []
      const keptPledgeUpdates: { id: string; clearPi: boolean }[] = []

      await Promise.allSettled(allPledges.map(async (pledge: any) => {
        const pledgerIdStr = pledge.userId.toString()
        const isDenied = deniedVoterIds.has(pledgerIdStr)

        if (isDenied) {
          // Cancel the existing hold so the card is unblocked; will be re-held on next acceptance
          if (pledge.stripePaymentIntentId) {
            try {
              const pi = await stripe.paymentIntents.retrieve(pledge.stripePaymentIntentId)
              if (pi.status === 'requires_capture') {
                await stripe.paymentIntents.cancel(pledge.stripePaymentIntentId)
              }
            } catch (err: any) {
              console.error(`[worker-decision] kept pledge PI cancel failed ${pledge._id}:`, err?.message)
            }
          }
          keptPledgeUpdates.push({ id: pledge._id.toString(), clearPi: !!pledge.stripePaymentIntentId })
          return
        }

        if (!pledge.stripePaymentIntentId) {
          pledgeIdsToDelete.push(pledge._id.toString())
          return
        }
        try {
          if (applicantUser?.stripeAccountId) {
            const pi = await stripe.paymentIntents.retrieve(pledge.stripePaymentIntentId)
            if (pi.status === 'requires_capture') {
              await stripe.paymentIntents.capture(pledge.stripePaymentIntentId)
              const captured = await stripe.paymentIntents.retrieve(pledge.stripePaymentIntentId)
              const chargeId = captured.latest_charge as string
              if (chargeId) {
                await stripe.transfers.create({
                  amount: pledge.amount * 100,
                  currency: 'usd',
                  destination: applicantUser.stripeAccountId,
                  source_transaction: chargeId,
                  description: `Partial payment for issue ${issueId}`,
                })
              }
            }
          }
          pledgeIdsToDelete.push(pledge._id.toString())
        } catch (err: any) {
          console.error(`[worker-decision] pledge ${pledge._id} processing failed:`, err?.message)
          pledgeIdsToDelete.push(pledge._id.toString())
        }
      }))

      const keptPledgeIds = keptPledgeUpdates.map((u) => u.id)
      const keptPledgeIdsToResetPi = keptPledgeUpdates.filter((u) => u.clearPi).map((u) => u.id)

      // Mark completion as partial payout, revert issue to open
      await Promise.all([
        Completion.findByIdAndUpdate(activeCompletion._id, { status: 'partial', payoutAmount, totalPledged }),
        Issue.findByIdAndUpdate(issueId, { $set: { status: 'open', acceptedApplicantId: null, completionStatus: null } }),
        pledgeIdsToDelete.length > 0 ? Pledge.deleteMany({ _id: { $in: pledgeIdsToDelete } }) : Promise.resolve(),
        Pledge.deleteMany({ issueId, withdrawn: true }),
        keptPledgeIds.length > 0 ? Pledge.updateMany({ _id: { $in: keptPledgeIds } }, { $unset: { applicantId: '' } }) : Promise.resolve(),
        keptPledgeIdsToResetPi.length > 0 ? Pledge.updateMany({ _id: { $in: keptPledgeIdsToResetPi } }, { $unset: { stripePaymentIntentId: '' } }) : Promise.resolve(),
        Applicant.deleteOne({ _id: acceptedApplicant._id }),
      ])

      const updatedIssue = await Issue.findById(issueId)
        .populate({ path: 'author', select: '_id username avatar', populate: { path: 'avatar', select: '_id variants' } })
        .populate('images')
        .lean() as any

      const [p, a] = await Promise.all([
        Pledge.find({ issueId }).populate(USER_WITH_AVATAR_POPULATE).lean(),
        Applicant.find({ issueId }).populate(APPLICANT_FULL_POPULATE).lean(),
      ])

      const prevCompletions = await Completion.find({ issueId, status: { $in: ['denied', 'partial'] } })
        .populate('images')
        .populate({ path: 'workerUserId', select: '_id username avatar', populate: { path: 'avatar', select: '_id variants' } })
        .sort({ createdAt: 1 }).lean() as any[]

      const serializedNeed = serializeIssue({ ...updatedIssue, pledged: p, applicants: a })
      const serializedOldCompletion = serializeCompletion(activeCompletion, issueId)
      const serializedPrevCompletions = prevCompletions.map((c: any) => serializeCompletion(c, issueId))

      emitIssueCompletionReviewed({ issueId, completion: { ...serializedOldCompletion, status: 'partial' }, issue: serializedNeed, previousCompletions: serializedPrevCompletions })
        .catch((err: any) => console.warn('[socket]', err?.message ?? err))

      return c.json({ issue: serializedNeed })

    } else {
      // extend: mark current completion as denied, reset for resubmission
      await Completion.findByIdAndUpdate(activeCompletion._id, { status: 'denied' })
      await Issue.findByIdAndUpdate(issueId, { completionStatus: null })

      const newDeadline = new Date(Date.now() + 24 * 60 * 60 * 1000)
      await Applicant.findByIdAndUpdate(acceptedApplicant._id, { completionDeadline: newDeadline })

      const updatedIssue = await Issue.findById(issueId)
        .populate({ path: 'author', select: '_id username avatar', populate: { path: 'avatar', select: '_id variants' } })
        .populate('images')
        .lean() as any

      const [p, a] = await Promise.all([
        Pledge.find({ issueId }).populate(USER_WITH_AVATAR_POPULATE).lean(),
        Applicant.find({ issueId }).populate(APPLICANT_FULL_POPULATE).lean(),
      ])

      const prevCompletions = await Completion.find({ issueId, status: { $in: ['denied', 'partial'] } })
        .populate('images')
        .populate({ path: 'workerUserId', select: '_id username avatar', populate: { path: 'avatar', select: '_id variants' } })
        .sort({ createdAt: 1 }).lean() as any[]

      const serializedNeed = serializeIssue({ ...updatedIssue, pledged: p, applicants: a })
      const serializedOldCompletion = serializeCompletion(activeCompletion, issueId)
      const serializedPrevCompletions = prevCompletions.map((c: any) => serializeCompletion(c, issueId))

      emitIssueCompletionReviewed({ issueId, completion: { ...serializedOldCompletion, status: 'denied' }, issue: serializedNeed, previousCompletions: serializedPrevCompletions })
        .catch((err: any) => console.warn('[socket]', err?.message ?? err))

      sendPushToUsers(
        [acceptedApplicant.userId.toString()],
        'Extension granted',
        'You have 24 hours to resubmit your work photos.',
        { issueId }
      ).catch((err: any) => console.warn('[push]', err?.message ?? err))

      return c.json({ issue: serializedNeed })
    }
  } catch (err: any) {
    console.error('[commission/worker-decision POST]', err)
    return c.json({ error: 'Failed to process worker decision' }, 500)
  }
})

// PATCH /api/mobile/issues/:id/complete — manual settlement trigger
sub.patch('/api/mobile/issues/:id/complete', authMiddleware, async (c) => {
  const token = c.get('token')
  const id = c.req.param('id')
  if (!isValidObjectId(id)) return c.json({ error: 'Invalid issue ID' }, 400)

  try {
    await connectToDatabase()
    const need = await Issue.findById(id)
    if (!need) return c.json({ error: 'Issue not found' }, 404)

    const isAuthor = need.author.toString() === token.id
    const isAdmin = token.role === 'admin'
    if (!isAuthor && !isAdmin) return c.json({ error: 'Forbidden' }, 403)

    if (need.status !== 'completed') await settleIssue(id)

    const updatedIssue = await Issue.findById(id)
      .populate({ path: 'author', select: '_id username avatar', populate: { path: 'avatar', select: '_id variants' } })
      .populate('images')
      .lean() as any

    const [pledges, applicants] = await Promise.all([
      Pledge.find({ issueId: id }).populate(USER_WITH_AVATAR_POPULATE).lean(),
      Applicant.find({ issueId: id }).lean(),
    ])

    const serializedIssue = serializeIssue({ ...updatedIssue, pledged: pledges, applicants })

    const activeCompletion = await Completion.findOne({ issueId: id, status: { $in: ['pending', 'approved', 'worker_decision'] } })
      .populate('images')
      .populate({ path: 'workerUserId', select: '_id username avatar', populate: { path: 'avatar', select: '_id variants' } })
      .lean() as any

    if (activeCompletion) {
      emitIssueCompletionReviewed({
        issueId: id,
        completion: serializeCompletion(activeCompletion, id),
        issue: serializedIssue,
      }).catch((err: any) => console.warn('[socket]', err?.message ?? err))

      const worker = (serializedIssue.applicants as any[]).find((a: any) => a.status === 'accepted')
      const recipientIds = [
        (serializedIssue.author as any)?.id,
        ...(serializedIssue.pledged as any[]).map((p: any) => p.userId),
        worker?.userId,
      ].filter((uid): uid is string => !!uid)
      sendPushToUsers(recipientIds, 'Work approved', 'Payment has been released — the issue is resolved.', { issueId: id })
        .catch((err: any) => console.warn('[push]', err?.message ?? err))
    }

    return c.json({ issue: serializedIssue })
  } catch (err: any) {
    console.error('[mobile/issues/complete PATCH]', err)
    return c.json({ error: err?.message ?? 'Failed to complete issue' }, 500)
  }
})

export default sub
