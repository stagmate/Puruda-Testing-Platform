import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireRole, ADMIN_ONLY } from "@/lib/api-auth"
import { PLANS, isPlan, nextPeriod } from "@/lib/subscription"
import { latestPaidEnd } from "@/lib/subscription-server"
import { normalizeIndianMobile } from "@/lib/phone"

const userSelect = { id: true, name: true, phoneAccount: { select: { phone: true } } } as const

// Every subscription request and plan, newest first (admins).
export async function GET() {
    const auth = await requireRole(ADMIN_ONLY)
    if (auth.response) return auth.response
    const rows = await db.subscription.findMany({
        include: { user: { select: userSelect } },
        orderBy: { createdAt: "desc" },
        take: 1000,
    })
    return NextResponse.json(rows.map(({ user, ...r }) => ({ ...r, user: { id: user.id, name: user.name, phone: user.phoneAccount?.phone ?? null } })))
}

// Give a student a plan directly (e.g. paid in cash). Body: { phone, plan, note? }
export async function POST(req: Request) {
    const auth = await requireRole(ADMIN_ONLY)
    if (auth.response) return auth.response
    const body = await req.json().catch(() => null)
    if (!isPlan(body?.plan)) return new NextResponse("Choose a plan", { status: 400 })
    const phone = normalizeIndianMobile(body?.phone)
    if (!phone) return new NextResponse("Enter a 10-digit Indian mobile number", { status: 400 })
    const account = await db.phoneAccount.findUnique({ where: { phone }, select: { userId: true } })
    if (!account) return new NextResponse("No student has signed up with this mobile number yet. Ask them to sign up at /pyq first.", { status: 404 })
    const period = nextPeriod(body.plan, await latestPaidEnd(account.userId))
    const sub = await db.subscription.create({
        data: {
            userId: account.userId, plan: body.plan, amount: PLANS[body.plan as keyof typeof PLANS].amount, status: "ACTIVE",
            note: typeof body.note === "string" && body.note.trim() ? body.note.trim().slice(0, 200) : "Added by admin",
            ...period, decidedAt: new Date(), decidedBy: auth.user.id,
        },
    })
    return NextResponse.json(sub)
}
