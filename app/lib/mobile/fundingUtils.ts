import Rating from '@/app/lib/models/rating'

type PledgeDoc = { amount: number; applicantId?: { toString(): string } }
type CandidateDoc = { _id: unknown; userId: { toString(): string }; rate?: number; createdAt: string | Date }

export function effectiveFunding(allPledges: PledgeDoc[], applicantId: string): number {
  const blanket  = allPledges.filter((p) => !p.applicantId).reduce((s, p) => s + p.amount, 0)
  const directed = allPledges.filter((p) => p.applicantId?.toString() === applicantId).reduce((s, p) => s + p.amount, 0)
  return blanket + directed
}

export async function selectFundedWinner(
  candidates: CandidateDoc[],
  allPledges: PledgeDoc[],
): Promise<CandidateDoc | null> {
  const totalPledged = allPledges.reduce((sum: number, p) => sum + (p.amount ?? 0), 0)
  const funded = candidates.filter(
    (a) => a.rate != null && totalPledged >= a.rate
  )
  if (funded.length === 0) return null

  const userIds = funded.map((a) => a.userId)
  const ratingDocs = await Rating.find({ workerId: { $in: userIds } }).lean() as unknown as Array<{ workerId: { toString(): string }; vote: string }>
  const repMap = new Map<string, number>()
  for (const uid of userIds) {
    const uidStr = uid.toString()
    const window = ratingDocs.filter((r) => r.workerId.toString() === uidStr).slice(-100)
    const rate = window.length === 0 ? -1 : window.filter((r) => r.vote === 'approve').length / window.length
    repMap.set(uidStr, rate)
  }

  funded.sort((a, b) => {
    const repDiff = (repMap.get(b.userId.toString()) ?? -1) - (repMap.get(a.userId.toString()) ?? -1)
    return repDiff !== 0 ? repDiff : new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  })

  return funded[0]
}
