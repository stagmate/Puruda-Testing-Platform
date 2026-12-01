// Deploy step: import the printed papers in prisma/seed-data/*/ into the
// question bank and build their tests (see lib/paper-import.ts). Runs only on
// production builds (or with IMPORT_PAPERS=1), is safe to run repeatedly (a
// paper whose test already exists is skipped), and never fails the build.
import fs from "fs"
import path from "path"
import { PrismaClient, type Prisma } from "@prisma/client"
import { matchBatches, questionFields, readManifest, sameSubject, type PaperQuestion } from "../lib/paper-import"
import { MARKING_PRESETS } from "../lib/marking"
import { encodeQuestionOrder } from "../lib/test-order"

const ROOT = path.join(__dirname, "../prisma/seed-data")
const MIME: Record<string, string> = { webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg" }

type Tx = Prisma.TransactionClient

/** Stores a question's figure and option pictures; returns their URLs. */
async function storeImages(tx: Tx, dir: string, q: PaperQuestion) {
    const store = async (file: string | null) => {
        if (!file) return null
        const data = fs.readFileSync(path.join(dir, file))
        const asset = await tx.asset.create({
            data: { mimeType: MIME[file.split(".").pop()!.toLowerCase()], size: data.length, data, uploadedBy: "paper-import" },
            select: { id: true },
        })
        return `/api/assets/${asset.id}`
    }
    return {
        image: await store(q.image),
        optionImages: await Promise.all(q.optionImages.map(store)),
        solution: await store(q.solutionImage),
    }
}

/**
 * A paper imported earlier, before parts of it were typed out. Questions are
 * matched by paper order (ids, tests and students' answers are kept):
 * - a question with no typed text gets its typed version (text, options, diagrams);
 * - a question with no typed solution gets the typed solution, and its diagram
 *   replaces the printed solution image.
 */
async function upgradePaper(db: PrismaClient, dir: string, examTag: string, questions: PaperQuestion[]) {
    const existing = await db.question.findMany({
        where: { examTag },
        select: { id: true, text: true, solution: true, solutionImageUrl: true, subject: { select: { name: true } } },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    })
    const pairs = existing.map((e, i) => ({ e, q: questions[i] }))
    const typeText = pairs.filter(({ e, q }) => q?.text && !e.text.trim())
    const typeSolution = pairs.filter(({ e, q }) => q?.solution && !e.solution?.trim())
    if (typeText.length === 0 && typeSolution.length === 0) return
    if (existing.length !== questions.length || existing.some((e, i) => !sameSubject(e.subject?.name ?? "", questions[i].subject))) {
        return console.log(`[papers] "${examTag}": the bank's questions don't line up with the paper; not updating them`)
    }
    const replaced: string[] = []
    await db.$transaction(async tx => {
        for (const { e, q } of typeText) {
            const urls = await storeImages(tx, dir, { ...q, solutionImage: null })
            // Solutions are handled below, only where the bank has none.
            await tx.question.update({ where: { id: e.id }, data: { ...questionFields(q, urls), solution: undefined } })
        }
        for (const { e, q } of typeSolution) {
            const urls = await storeImages(tx, dir, { ...q, image: null, optionImages: [] })
            await tx.question.update({ where: { id: e.id }, data: { solution: q.solution, solutionImageUrl: urls.solution } })
            if (e.solutionImageUrl) replaced.push(e.solutionImageUrl)
        }
        // The printed solution images are no longer used anywhere: free them.
        const ids = replaced.map(u => u.match(/^\/api\/assets\/([\w-]+)$/)?.[1]).filter((id): id is string => !!id)
        if (ids.length) await tx.asset.deleteMany({ where: { id: { in: ids }, uploadedBy: "paper-import" } })
    }, { timeout: 180_000, maxWait: 30_000 })
    if (typeText.length) console.log(`[papers] "${examTag}": typed out ${typeText.length} questions`)
    if (typeSolution.length) console.log(`[papers] "${examTag}": typed out ${typeSolution.length} solutions`)
}

async function importPaper(db: PrismaClient, dir: string) {
    const { manifest, problems } = readManifest(JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8")))
    if (!manifest) return console.log(`[papers] ${path.basename(dir)}: skipped, ${problems.join("; ")}`)
    const { test, examTag, questions } = manifest
    const already = await db.question.count({ where: { examTag } })
    if (already > 0) {
        await upgradePaper(db, dir, examTag, questions)
        return console.log(`[papers] "${test.title}": ${already} questions tagged "${examTag}" are already in the bank`)
    }
    if (await db.test.findFirst({ where: { title: test.title }, select: { id: true } })) {
        return console.log(`[papers] "${test.title}" already exists`)
    }

    // Batches for the test: every batch whose batch or course name matches (all timings).
    const allBatches = await db.batch.findMany({ select: { id: true, name: true, courseId: true, course: { select: { name: true } } } })
    const batches = matchBatches(allBatches, test.batchMatch, test.batchExclude)
    const courseIds = [...new Set(batches.map(b => b.courseId))]
    const courseId = courseIds.length === 1 ? courseIds[0] : null

    const created = await db.$transaction(async tx => {
        // Subjects and chapters, matched by name (created if missing).
        const subjects = await tx.subject.findMany()
        const subjectId = async (name: string) => {
            let s = subjects.find(x => sameSubject(x.name, name))
            if (!s) { s = await tx.subject.create({ data: { name } }); subjects.push(s) }
            return s.id
        }
        const chapterIds = new Map<string, string>()
        const chapterId = async (sid: string, name: string | null) => {
            if (!name) return null
            const key = `${sid}\u0000${name.toLowerCase()}`
            if (!chapterIds.has(key)) {
                const found = await tx.chapter.findFirst({ where: { subjectId: sid, name: { equals: name, mode: "insensitive" } } })
                chapterIds.set(key, (found ?? (await tx.chapter.create({ data: { subjectId: sid, name } }))).id)
            }
            return chapterIds.get(key)!
        }

        const base = Date.now() - questions.length * 1000
        const ids: string[] = []
        for (const q of questions) {
            const sid = await subjectId(q.subject)
            const urls = await storeImages(tx, dir, q)
            const data: Prisma.QuestionUncheckedCreateInput = {
                ...questionFields(q, urls),
                solutionImageUrl: urls.solution,
                examTag,
                subjectId: sid,
                chapterId: await chapterId(sid, q.chapter),
                courseId,
                createdAt: new Date(base + q.number * 1000), // keeps paper order in the bank
            }
            ids.push((await tx.question.create({ data, select: { id: true } })).id)
        }

        return tx.test.create({
            data: {
                title: test.title,
                type: test.type,
                duration: test.duration,
                markingScheme: JSON.stringify(MARKING_PRESETS[test.marking].scheme),
                questionOrder: encodeQuestionOrder(ids),
                courseId,
                // Published for the matched batches, open at any time; without a
                // matching batch it stays a draft (a test with no batches would be
                // open to every student).
                isPublished: batches.length > 0,
                batches: { connect: batches.map(b => ({ id: b.id })) },
                questions: { connect: ids.map(id => ({ id })) },
            },
            select: { id: true },
        })
    }, { timeout: 180_000, maxWait: 30_000 })

    console.log(`[papers] created "${test.title}" (${created.id}) with ${questions.length} questions` +
        (batches.length ? `, published for ${batches.map(b => `${b.course?.name ?? ""} / ${b.name}`).join(", ")}` : ", as a draft: no matching batch found"))
}

async function main() {
    if (process.env.VERCEL_ENV !== "production" && process.env.IMPORT_PAPERS !== "1") {
        console.log("[papers] skipped (not a production build)")
        return
    }
    const db = new PrismaClient()
    try {
        for (const name of fs.readdirSync(ROOT).sort()) {
            const dir = path.join(ROOT, name)
            if (fs.existsSync(path.join(dir, "manifest.json"))) {
                try { await importPaper(db, dir) } catch (e) { console.error(`[papers] ${name} failed:`, e) }
            }
        }
    } finally {
        await db.$disconnect()
    }
}

main().catch(error => console.error("[papers] failed (build continues):", error))
