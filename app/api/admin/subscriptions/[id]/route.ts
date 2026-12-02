import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireRole, ADMIN_ONLY } from "@/lib/api-auth"
import { isPlan, nextPeriod } from "@/lib/subscription"
import { latestPaidEnd } from "@/lib/subscription-server"

type Params = { params: Promise<{ id: string }> }

// Body: { action: "approve" | "reject" | "cancel", note? }
//   approve: payment received; access runs from now (or from the end of the
//            student's current period) for the plan's length.
//   reject:  payment not found; the student sees the note.
//   cancel:  end an active plan now.
export async function PATCH(req: Request, { params }: Params) {
    const auth = await requireRole(ADMIN_ONLY)
    if (auth.response) return auth.response
    const { id } = await params
    const body = await req.json().catch(() => null)
    const note = typeof body?.note === "string" && body.note.trim() ? body.note.trim().slice(0, 200) : null
    const sub = await db.subscription.findUnique({ where: { id } })
    if (!sub) return new NextResponse("Not found", { status: 404 })
    const decided = { decidedAt: new Date(), decidedBy: auth.user.id }

    if (body?.action === "approve") {
        if (sub.status !== "PENDING") return new NextResponse("Only a waiting payment can be approved", { status: 409 })
        if (!isPlan(sub.plan)) return new NextResponse("Unknown plan", { status: 400 })
        const period = nextPeriod(sub.plan, await latestPaidEnd(sub.userId))
        return NextResponse.json(await db.subscription.update({ where: { id }, data: { status: "ACTIVE", ...period, ...decided, ...(note ? { note } : {}) } }))
    }
    if (body?.action === "reject") {
        if (sub.status !== "PENDING") return new NextResponse("Only a waiting payment can be rejected", { status: 409 })
        return NextResponse.json(await db.subscription.update({ where: { id }, data: { status: "REJECTED", note: note ?? "Payment not received", ...decided } }))
    }
    if (body?.action === "cancel") {
        if (sub.status !== "ACTIVE") return new NextResponse("Only an active plan can be cancelled", { status: 409 })
        const now = new Date()
        // A queued renewal that hasn't started yet simply never starts.
        const endsAt = sub.startsAt && sub.startsAt > now ? sub.startsAt : now
        return NextResponse.json(await db.subscription.update({ where: { id }, data: { status: "CANCELLED", endsAt, note: note ?? "Cancelled by admin", ...decided } }))
    }
    return new NextResponse("Unknown action", { status: 400 })
}
