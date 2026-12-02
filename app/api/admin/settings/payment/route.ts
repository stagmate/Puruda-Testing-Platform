import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireRole, ADMIN_ONLY } from "@/lib/api-auth"
import { isUpiId } from "@/lib/subscription"
import { PAYMENT_KEYS, paymentSettings } from "@/lib/subscription-server"

// Where students send subscription payments.
export async function GET() {
    const auth = await requireRole(ADMIN_ONLY)
    if (auth.response) return auth.response
    return NextResponse.json(await paymentSettings())
}

// Body: { upiId, payee }
export async function PUT(req: Request) {
    const auth = await requireRole(ADMIN_ONLY)
    if (auth.response) return auth.response
    const body = await req.json().catch(() => null)
    const upiId = typeof body?.upiId === "string" ? body.upiId.trim() : ""
    const payee = typeof body?.payee === "string" ? body.payee.trim().slice(0, 60) : ""
    if (!isUpiId(upiId)) return new NextResponse("Enter a valid UPI ID, like yourname@okicici", { status: 400 })
    if (!payee) return new NextResponse("Enter the name students will see when paying", { status: 400 })
    await db.$transaction([
        db.appSetting.upsert({ where: { key: PAYMENT_KEYS.upiId }, update: { value: upiId }, create: { key: PAYMENT_KEYS.upiId, value: upiId } }),
        db.appSetting.upsert({ where: { key: PAYMENT_KEYS.payee }, update: { value: payee }, create: { key: PAYMENT_KEYS.payee, value: payee } }),
    ])
    return NextResponse.json({ upiId, payee })
}
