import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireRole } from "@/lib/api-auth"
import { finalizeExpiredAttempts } from "@/lib/finalize-attempts"
import { seesOnlyAssignedTests } from "@/lib/test-access"

// Tests the logged-in student can see: published, and either assigned to one of
// their batches or not assigned to any batch (unless their batch is set to
// "assigned tests only"). A test for subscribers with no batch is not open to
// every student: it is for individual subscribers only.
export async function GET() {
    const auth = await requireRole(["STUDENT", "ADMIN"])
    if (auth.response) return auth.response
    const userId = auth.user.id
    if (auth.user.role === "STUDENT") await finalizeExpiredAttempts({ userId })
    const assignedOnly = auth.user.role === "STUDENT" && await seesOnlyAssignedTests(userId)

    const tests = await db.test.findMany({
        where: auth.user.role === "ADMIN" ? { isPublished: true } : {
            isPublished: true,
            OR: [
                ...(assignedOnly ? [] : [{ batches: { none: {} }, forSubscribers: false }]),
                { batches: { some: { students: { some: { id: userId } } } } }
            ]
        },
        select: {
            id: true,
            title: true,
            type: true,
            duration: true,
            startTime: true,
            endTime: true,
            _count: { select: { questions: true } },
            attempts: { where: { userId }, select: { submittedAt: true } }
        },
        orderBy: { createdAt: "desc" }
    })

    return NextResponse.json(tests.map(({ attempts, ...t }) => ({
        ...t,
        submitted: attempts.some(a => a.submittedAt !== null)
    })))
}
