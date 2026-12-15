// app/lib/mobile/pledgePayments.ts
// Stripe PaymentIntent lifecycle for pledge holds.
//
// Design: pledges are held (manual-capture PI) when an applicant is accepted,
// captured and transferred on approval (settleIssue), and cancelled on deletion.
// Denial keeps holds intact so the worker can resubmit.

if (typeof window !== 'undefined') throw new Error('Server-only module')

import stripe from '@/app/lib/stripe'
import Pledge from '@/app/lib/models/pledge'
import UserModel from '@/app/lib/models/user'

type LeanPledge = { _id: unknown; userId: unknown; amount: number; stripePaymentIntentId?: string }
type LeanUser = { stripeCustomerId?: string; stripeDefaultPaymentMethodId?: string }

// Called in tryAutoAccept immediately after an applicant is accepted.
// Creates a manual-capture hold on every pledge that doesn't yet have a PI.
// Best-effort: individual failures are logged but don't block acceptance.
export async function holdPledges(issueId: string): Promise<void> {
  const pledges = await Pledge.find({
    issueId,
    stripePaymentIntentId: { $exists: false },
  }).lean() as LeanPledge[]

  if (pledges.length === 0) return

  const userIds = pledges.map((p) => p.userId)
  const userDocs = await UserModel.find({ _id: { $in: userIds } })
    .select('stripeCustomerId stripeDefaultPaymentMethodId').lean() as (LeanUser & { _id: unknown })[]
  const userMap = new Map(userDocs.map((u) => [String(u._id), u as LeanUser]))

  await Promise.allSettled(
    pledges.map(async (pledge) => {
      try {
        const user = userMap.get(String(pledge.userId)) ?? null
        if (!user?.stripeCustomerId || !user?.stripeDefaultPaymentMethodId) {
          console.warn(`[holdPledges] pledge ${pledge._id} owner has no payment method — skipping`)
          return
        }

        const pi = await stripe.paymentIntents.create(
          {
            amount: Math.round(pledge.amount * 100),
            currency: 'usd',
            customer: user.stripeCustomerId,
            payment_method: user.stripeDefaultPaymentMethodId,
            capture_method: 'manual',
            confirm: true,
            off_session: true,
          },
          { idempotencyKey: `hold-pledge-${pledge._id}` }
        )

        await Pledge.findByIdAndUpdate(pledge._id, { stripePaymentIntentId: pi.id })
      } catch (err: unknown) {
        console.error(`[holdPledges] failed for pledge ${pledge._id}:`, err instanceof Error ? err.message : err)
      }
    })
  )
}

// Called when an issue is permanently removed (admin delete or flag approval).
// Cancels uncaptured holds; refunds anything that was already captured.
// Best-effort: individual failures are logged but don't block the delete.
export async function releasePledgeHolds(issueId: string): Promise<void> {
  const pledges = await Pledge.find({
    issueId,
    stripePaymentIntentId: { $exists: true, $ne: null },
  }).lean() as LeanPledge[]

  if (pledges.length === 0) return

  await Promise.allSettled(
    pledges.map(async (pledge) => {
      if (!pledge.stripePaymentIntentId) return
      const piId = pledge.stripePaymentIntentId
      try {
        const pi = await stripe.paymentIntents.retrieve(piId)
        if (pi.status === 'requires_capture') {
          await stripe.paymentIntents.cancel(piId)
        } else if (pi.status === 'succeeded') {
          await stripe.refunds.create({ payment_intent: piId })
        }
        // canceled / requires_payment_method / etc. — nothing to do
      } catch (err: unknown) {
        const e = err as { code?: string; message?: string };
        if (e?.code !== 'charge_already_refunded')
          console.error(`[releasePledgeHolds] failed for pledge ${pledge._id}:`, e?.message ?? err)
      }
    })
  )
}
