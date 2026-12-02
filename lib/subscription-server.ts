// Server helpers for subscriptions and the UPI payment settings.
import type { Prisma } from "@prisma/client"
import { db } from "@/lib/db"
import { accessUntil } from "@/lib/subscription"

/** Until when the user has subscriber access, or null if they have none now. */
export async function subscriberUntil(userId: string, now = new Date()): Promise<Date | null> {
    const subs = await db.subscription.findMany({
        where: { userId, status: "ACTIVE", startsAt: { lte: now }, endsAt: { gt: now } },
        select: { status: true, startsAt: true, endsAt: true },
    })
    if (subs.length === 0) return null
    // Renewals start when the current period ends: follow the chain to its end.
    const all = await db.subscription.findMany({ where: { userId, status: "ACTIVE" }, select: { status: true, startsAt: true, endsAt: true } })
    return accessUntil(all, now)
}

/** Latest end of any approved period (current or queued), for starting the next one. */
export async function latestPaidEnd(userId: string): Promise<Date | null> {
    const last = await db.subscription.findFirst({ where: { userId, status: "ACTIVE" }, orderBy: { endsAt: "desc" }, select: { endsAt: true } })
    return last?.endsAt ?? null
}

export const PAYMENT_KEYS = { upiId: "payment.upiId", payee: "payment.payee" } as const

export async function paymentSettings(): Promise<{ upiId: string; payee: string }> {
    const rows = await db.appSetting.findMany({ where: { key: { in: Object.values(PAYMENT_KEYS) } } })
    const get = (k: string) => rows.find(r => r.key === k)?.value ?? ""
    return { upiId: get(PAYMENT_KEYS.upiId), payee: get(PAYMENT_KEYS.payee) || "IIT NEET Prep" }
}

/**
 * Questions for subscriber question-bank practice: everything in the bank
 * except free PYQs, questions used in any test (so institute mocks aren't
 * given away), and the placeholder seed questions.
 */
export const BANK_PRACTICE = {
    pyqPaperId: null,
    tests: { none: {} },
    NOT: { text: { startsWith: "Sample question" } },
} satisfies Prisma.QuestionWhereInput
