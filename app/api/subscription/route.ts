import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireRole, LEARNER_ONLY } from "@/lib/api-auth"
import { PLANS, cleanUtr, isPlan } from "@/lib/subscription"
import { paymentSettings, subscriberUntil } from "@/lib/subscription-server"

// The learner's subscription: plans, where to pay, access, and requests.
export async function GET() {
    const auth = await requireRole(LEARNER_ONLY)
    if (auth.response) return auth.response
    const [until, payment, requests] = await Promise.all([
        subscriberUntil(auth.user.id),
        paymentSettings(),
        db.subscription.findMany({
            where: { userId: auth.user.id },
            select: { id: true, plan: true, amount: true, status: true, utr: true, note: true, startsAt: true, endsAt: true, createdAt: true },
            orderBy: { createdAt: "desc" },
            take: 12,
        }),
    ])
    return NextResponse.json({
        plans: PLANS,
        payment: { upiId: payment.upiId || null, payee: payment.payee },
        activeUntil: until,
        pending: requests.find(r => r.status === "PENDING") ?? null,
        history: requests,
    })
}

// "I've paid": record a UPI payment for an admin to confirm. Body: { plan, utr }
export async function POST(req: Request) {
    const auth = await requireRole(["LEARNER"])
    if (auth.response) return auth.response
    const body = await req.json().catch(() => null)
    if (!isPlan(body?.plan)) return new NextResponse("Choose a plan", { status: 400 })
    const utr = cleanUtr(body?.utr)
    if (!utr) return new NextResponse("Enter the UPI transaction ID (UTR) from your payment app: 6–35 letters or digits", { status: 400 })

    if (!(await paymentSettings()).upiId) return new NextResponse("Payments aren't open yet. Please try again later.", { status: 503 })
    if (await db.subscription.findFirst({ where: { userId: auth.user.id, status: "PENDING" }, select: { id: true } })) {
        return new NextResponse("You already have a payment waiting for confirmation", { status: 409 })
    }
    if (await db.subscription.findFirst({ where: { utr, status: { not: "REJECTED" } }, select: { id: true } })) {
        return new NextResponse("This transaction ID has already been used", { status: 409 })
    }
    const sub = await db.subscription.create({
        data: { userId: auth.user.id, plan: body.plan, amount: PLANS[body.plan as keyof typeof PLANS].amount, utr },
        select: { id: true, status: true },
    })
    return NextResponse.json(sub)
}
