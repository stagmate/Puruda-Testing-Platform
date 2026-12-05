// Deploy step: one-time data updates, each applied once and recorded in the
// DeployStep table so a later deploy never repeats it (and later changes made
// in the admin portal stick). Runs on production builds (or with
// ONE_TIME_UPDATES=1) and never fails the build.
import { PrismaClient, type Prisma } from "@prisma/client"
import { PAYMENT_KEYS } from "../lib/subscription"

type Step = { id: string; run: (tx: Prisma.TransactionClient) => Promise<string> }

const IST = (iso: string) => new Date(`${iso}+05:30`)

const GUIDE = {
    title: "Welcome to IIT NEET Prep: how to use the platform",
    content: [
        "IIT NEET Prep is your online test platform for JEE and NEET preparation. Here is how to use it:",
        "",
        "1. Log in: use Student login with the email and password your institute gave you.",
        "2. Your tests: the dashboard lists the tests released to your batch, with their timings. Press Start test when a test is open.",
        "3. Before you start: use a laptop or desktop if you can, with a steady internet connection. The test runs in full screen. Leaving full screen or switching tabs counts as a warning, and after 3 warnings the test is submitted automatically.",
        "4. During the test: tap an option to answer, or type your answer for numerical questions. Use Previous / Next or the question list to move around, and Clear response to remove an answer. Your answers are saved as you go, so a dropped connection doesn't lose them.",
        "5. Submitting: open every question at least once, then press Submit. When the timer runs out, the test is submitted automatically.",
        "6. Results: after submitting, open Results to see your score, rank, time per question, and every question with the correct answer and a worked solution.",
        "",
        "Free practice: anyone can practise JEE Main previous-year questions at iitneetprep.com/pyq. Sign up with your mobile number.",
    ].join("\n"),
    startsAt: new Date(),
    endsAt: IST("2027-06-30T23:59:59"),
}

const MOCK = {
    title: "New JEE Main mock test from Saturday, 5 December",
    content: [
        "A new full-length JEE Main mock test opens on Saturday, 5 December 2026.",
        "",
        "• Pattern: 75 questions, 25 each in Physics, Chemistry and Mathematics (20 multiple-choice + 5 numerical per subject)",
        "• Time: 3 hours",
        "• Marking: +4 for a correct answer, −1 for a wrong one, 0 if left blank",
        "• After you submit: your score, rank and a worked solution for every question",
        "",
        "It will appear under your tests on the dashboard from 5 December. Attempt it in one sitting, in full screen, like the real exam. All the best!",
    ].join("\n"),
    startsAt: new Date(),
    endsAt: IST("2026-12-31T23:59:59"),
}

const STEPS: Step[] = [
    {
        // Replace every announcement with the platform guide and the mock-test notice.
        id: "2026-12-02-announcements",
        run: async tx => {
            const admin = await tx.user.findFirst({ where: { role: "ADMIN" }, orderBy: { createdAt: "asc" }, select: { id: true } })
            if (!admin) throw new Error("no admin user to post announcements as")
            const { count } = await tx.announcement.deleteMany({})
            // The guide is posted a second earlier, so the mock notice sits on top.
            await tx.announcement.create({ data: { ...GUIDE, startsAt: new Date(GUIDE.startsAt.getTime() - 1000), authorId: admin.id } })
            await tx.announcement.create({ data: { ...MOCK, authorId: admin.id } })
            return `deleted ${count} announcements, posted 2`
        },
    },
    {
        // Student subscriptions are paid to this UPI ID (admins can change it under Subscriptions).
        id: "2026-12-03-payment-upi",
        run: async tx => {
            const upiId = "kushagra.singh05k-2@oksbi", payee = "Kushagra Kumar"
            for (const [key, value] of [[PAYMENT_KEYS.upiId, upiId], [PAYMENT_KEYS.payee, payee]] as const) {
                await tx.appSetting.upsert({ where: { key }, update: { value }, create: { key, value } })
            }
            return `payments go to ${upiId}`
        },
    },    {
        // New strong password for every admin account (the old one was the demo
        // default). Only its bcrypt hash is stored here. Open admin sessions end.
        id: "2026-12-05-admin-password",
        run: async tx => {
            const admins = await tx.user.findMany({ where: { role: "ADMIN" }, select: { id: true } })
            const ids = admins.map(a => a.id)
            await tx.user.updateMany({ where: { id: { in: ids } }, data: { password: "$2b$10$Yr/JIsdPVTKTgZNHhb/m4.jdLlYp5PfNYCl4fPssAUl4Sy6axb2m." } })
            await tx.userSession.updateMany({ where: { userId: { in: ids }, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: "signed_out" } })
            return `new password for ${ids.length} admin account(s)`
        },
    },
]

async function main() {
    if (process.env.VERCEL_ENV !== "production" && process.env.ONE_TIME_UPDATES !== "1") {
        console.log("[one-time] skipped (not a production build)")
        return
    }
    const db = new PrismaClient()
    try {
        const done = new Set((await db.deployStep.findMany({ select: { id: true } })).map(s => s.id))
        for (const step of STEPS) {
            if (done.has(step.id)) continue
            try {
                const note = await db.$transaction(async tx => {
                    const result = await step.run(tx)
                    await tx.deployStep.create({ data: { id: step.id } })
                    return result
                }, { timeout: 60_000, maxWait: 30_000 })
                console.log(`[one-time] ${step.id}: ${note}`)
            } catch (error) {
                console.error(`[one-time] ${step.id} failed (will retry next deploy):`, error)
            }
        }
    } finally {
        await db.$disconnect()
    }
}

main().catch(error => console.error("[one-time] failed (build continues):", error))
