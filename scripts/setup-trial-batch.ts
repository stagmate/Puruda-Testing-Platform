// Deploy step (one time): a trial batch of 6 student accounts that sees only
// two tests: the latest uploaded mock (JEE MOCK 1) and a 5-question trial test
// picked from the question bank. Runs on production builds (or with
// SETUP_TRIAL=1). Once the trial batch exists it does nothing, so later changes
// made in the admin portal (deleting the trial test, moving students) stick.
// Never fails the build.
import { PrismaClient, type Prisma } from "@prisma/client"
import { MARKING_PRESETS } from "../lib/marking"
import { encodeQuestionOrder } from "../lib/test-order"

const COURSE = "Trial"
const BATCH = "Trial Batch"
const MOCK_TITLE = "JEE MOCK 1"
const TRIAL_TITLE = "Trial Test (5 questions)"
const TRIAL_MINUTES = 15

// Passwords are given to the institute separately; only bcrypt hashes live here.
const STUDENTS = [
    { email: "trial1@iitneetprep.com", name: "Trial Student 1", passwordHash: "$2b$12$Wun.8kQOY3gplSTsfmqckOfz9I0OUvpCKz245eY5qoyvX/pVsIXqS" },
    { email: "trial2@iitneetprep.com", name: "Trial Student 2", passwordHash: "$2b$12$wfz32QaZS0S.x3NO8vbek.lgH1Elq5v6/atmwisj.LxPZbHDZJxli" },
    { email: "trial3@iitneetprep.com", name: "Trial Student 3", passwordHash: "$2b$12$ZmA2L7Dt7.33vqCRsbUeReDd/RahU.y3kVluHOUvudH.DftdYjc5C" },
    { email: "trial4@iitneetprep.com", name: "Trial Student 4", passwordHash: "$2b$12$dNAi7E.lsJirQqzJ3RN3TevTUHDmE620pLk6rMvXm/duwmDAaVUuW" },
    { email: "trial5@iitneetprep.com", name: "Trial Student 5", passwordHash: "$2b$12$7cHCwesjxIirdwjgeAKUF.G5UqJMxs47obF1ATLG9LSXyU1Dotmdm" },
    { email: "trial6@iitneetprep.com", name: "Trial Student 6", passwordHash: "$2b$12$T5mHGigvpHxhRNr9g6U6.erW3Zm87JmF6TAtTNzeiQQYnXN6YSEHK" }
]

/** Five questions for the trial test: real typed single-answer questions, Physics, Chemistry and Maths in turn, none from the mock if the bank has others. */
async function pickTrialQuestions(tx: Prisma.TransactionClient, mockIds: string[]) {
    const pool = await tx.question.findMany({
        // Skips the placeholder seed questions ("Sample question 3 for Physics …").
        where: { type: "SINGLE", NOT: [{ text: "" }, { text: { startsWith: "Sample question" } }, { id: { in: mockIds } }] },
        select: { id: true, imageUrl: true, subject: { select: { name: true } } },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    })
    // Questions without a picture first: they read best on any screen.
    pool.sort((a, b) => Number(!!a.imageUrl) - Number(!!b.imageUrl))
    const bySubject = (re: RegExp) => pool.filter(q => re.test(q.subject?.name ?? ""))
    const queues = [bySubject(/phys/i), bySubject(/chem/i), bySubject(/math/i)]
    const picked: string[] = []
    for (let round = 0; picked.length < 5 && queues.some(q => q.length > round); round++) {
        for (const q of queues) if (q[round] && picked.length < 5) picked.push(q[round].id)
    }
    for (const q of pool) if (picked.length < 5 && !picked.includes(q.id)) picked.push(q.id)
    // A bank with nothing else in it: fall back to the mock's own questions.
    for (const id of mockIds) if (picked.length < 5 && !picked.includes(id)) picked.push(id)
    return picked
}

async function main() {
    if (process.env.VERCEL_ENV !== "production" && process.env.SETUP_TRIAL !== "1") {
        console.log("[trial] skipped (not a production build)")
        return
    }
    const db = new PrismaClient()
    try {
        if (await db.batch.findFirst({ where: { name: BATCH, course: { name: COURSE } }, select: { id: true } })) {
            return console.log(`[trial] "${BATCH}" already set up`)
        }
        const taken = await db.user.findMany({ where: { email: { in: STUDENTS.map(s => s.email) } }, select: { email: true } })
        if (taken.length) return console.log(`[trial] not set up: ${taken.map(t => t.email).join(", ")} already exist`)

        const summary = await db.$transaction(async tx => {
            const course = await tx.course.upsert({ where: { name: COURSE }, update: {}, create: { name: COURSE }, select: { id: true } })
            const batch = await tx.batch.create({ data: { name: BATCH, courseId: course.id, assignedTestsOnly: true }, select: { id: true } })
            for (const s of STUDENTS) {
                await tx.user.create({ data: { email: s.email, name: s.name, password: s.passwordHash, role: "STUDENT", batches: { connect: { id: batch.id } } } })
            }

            // The latest uploaded mock, for this batch too.
            const mock = await tx.test.findFirst({
                where: { title: MOCK_TITLE },
                select: { id: true, isPublished: true, _count: { select: { batches: true } }, questions: { select: { id: true } } },
            })
            if (mock) {
                await tx.test.update({
                    where: { id: mock.id },
                    // A draft with no batches is published now: from here on it has a batch, so it isn't open to everyone.
                    data: { batches: { connect: { id: batch.id } }, ...(!mock.isPublished && mock._count.batches === 0 ? { isPublished: true } : {}) },
                })
            }

            const ids = await pickTrialQuestions(tx, mock?.questions.map(q => q.id) ?? [])
            if (ids.length) {
                await tx.test.create({
                    data: {
                        title: TRIAL_TITLE,
                        type: "MIXED",
                        duration: TRIAL_MINUTES,
                        markingScheme: JSON.stringify(MARKING_PRESETS.JEE_MAIN.scheme),
                        questionOrder: encodeQuestionOrder(ids),
                        isPublished: true,
                        batches: { connect: { id: batch.id } },
                        questions: { connect: ids.map(id => ({ id })) },
                    },
                })
            }
            return { mock: !!mock, questions: ids }
        }, { timeout: 60_000, maxWait: 30_000 })

        console.log(`[trial] created "${BATCH}" with ${STUDENTS.length} students; ` +
            (summary.mock ? `"${MOCK_TITLE}" assigned; ` : `"${MOCK_TITLE}" not found; `) +
            `"${TRIAL_TITLE}" with questions ${summary.questions.join(", ")}`)
    } finally {
        await db.$disconnect()
    }
}

main().catch(error => console.error("[trial] failed (build continues):", error))
