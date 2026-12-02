// Individual student subscriptions: plans, periods and UPI payment links.
// Full previous-year papers are free. A subscription unlocks chapter-wise
// practice (PYQs and the question bank), the question bank itself and the
// institute mock tests marked for subscribers.

/** How many questions the subscription opens up, as advertised (beyond the free PYQs). */
export const BANK_QUESTIONS = "80,000"

export const PLANS = {
    MONTHLY: { label: "Monthly", amount: 49, months: 1, per: "month" },
    YEARLY: { label: "Yearly", amount: 500, months: 12, per: "year" },
} as const

export type PlanKey = keyof typeof PLANS
export const isPlan = (v: unknown): v is PlanKey => v === "MONTHLY" || v === "YEARLY"

/** What the yearly plan saves against 12 monthly payments, in rupees. */
export const YEARLY_SAVING = PLANS.MONTHLY.amount * 12 - PLANS.YEARLY.amount

type Period = { status: string; startsAt: Date | string | null; endsAt: Date | string | null }

/** True if this subscription gives access at `now`. */
export function isActive(s: Period, now = new Date()): boolean {
    if (s.status !== "ACTIVE" || !s.startsAt || !s.endsAt) return false
    return new Date(s.startsAt) <= now && now < new Date(s.endsAt)
}

/** `months` calendar months after `from`; a day that doesn't exist (31 Jan + 1) becomes the month's last day. */
export function addMonths(from: Date, months: number): Date {
    const d = new Date(from)
    const day = d.getDate()
    d.setDate(1)
    d.setMonth(d.getMonth() + months)
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
    d.setDate(Math.min(day, last))
    return d
}

/**
 * The period a newly approved plan covers: from now, or straight after the
 * student's current access ends if they renew early (no days are lost).
 */
export function nextPeriod(plan: PlanKey, currentEnd: Date | null, now = new Date()) {
    const startsAt = currentEnd && currentEnd > now ? currentEnd : now
    return { startsAt, endsAt: addMonths(startsAt, PLANS[plan].months) }
}

/** The latest moment any of these subscriptions gives access until, if still in the future. */
export function accessUntil(subs: Period[], now = new Date()): Date | null {
    let until: Date | null = null
    for (const s of subs) {
        if (s.status !== "ACTIVE" || !s.endsAt) continue
        const end = new Date(s.endsAt)
        if (end > now && (!until || end > until)) until = end
    }
    return until
}

/** UPI transaction reference (UTR / transaction ID) as typed by a student. */
export function cleanUtr(raw: unknown): string | null {
    if (typeof raw !== "string") return null
    const v = raw.replace(/\s+/g, "").toUpperCase()
    return /^[A-Z0-9]{6,35}$/.test(v) ? v : null
}

export function isUpiId(v: unknown): v is string {
    return typeof v === "string" && /^[\w.-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/.test(v)
}

/** A upi://pay link that any UPI app (GPay, PhonePe, Paytm, BHIM) opens with the amount filled in. */
export function upiPayLink(o: { upiId: string; payee: string; amount: number; note: string }): string {
    // encodeURIComponent, not URLSearchParams: some UPI apps show a "+" for a space.
    const q = { pa: o.upiId, pn: o.payee, am: o.amount.toFixed(2), cu: "INR", tn: o.note.slice(0, 50) }
    return "upi://pay?" + Object.entries(q).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&")
}

/** AppSetting keys for where students send payments. */
export const PAYMENT_KEYS = { upiId: "payment.upiId", payee: "payment.payee" } as const

export const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`
