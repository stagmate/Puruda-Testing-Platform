// Deploy step: import the printed papers in prisma/seed-data/*/ into the
// question bank and build their tests (see lib/paper-import.ts). Runs only on
// production builds (or with IMPORT_PAPERS=1), is safe to run repeatedly (a
// paper whose test already exists is skipped), and never fails the build.
import fs from "fs"
import path from "path"
import { PrismaClient, type Prisma } from "@prisma/client"
import { matchBatches, questionFields, readManifest, sameSubject } from "../lib/paper-import"
import { MARKING_PRESETS } from "../lib/marking"
import { encodeQuestionOrder } from "../lib/test-order"

const ROOT = path.join(__dirname, "../prisma/seed-data")
const MIME: Record<string, string> = { webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg" }

async function importPaper(db: PrismaClient, dir: string) {
    const { manifest, problems } = readManifest(JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8")))
    if (!manifest) return console.log(`[papers] ${path.basename(dir)}: skipped, ${problems.join("; ")}`)
    const { test, examTag, questions } = manifest
    if (await db.test.findFirst({ where: { title: test.title }, select: { id: true } })) {
        return console.log(`[papers] "${test.title}" already exists`)
    }
    const already = await db.question.count({ where: { examTag } })
    if (already > 0) {
        return console.log(`[papers] "${test.title}": ${already} questions tagged "${examTag}" are already in the bank; not importing again`)
    }

    // Batches for the test: every batch whose batch or course name matches (all timings).
    const allBatches = await db.batch.findMany({ select: { id: true, name: true, courseId: true, course: { select: { name: true } } } })
    const batches = matchBatches(allBatches, test.batchMatch, test.batchExclude)
    const courseIds = [...new Set(batches.map(b => b.courseId))]
    const courseId = courseIds.length === 1 ? courseIds[0] : null

    const image = (file: string) => {
        const data = fs.readFileSync(path.join(dir, file))
        return { mimeType: MIME[file.split(".").pop()!.toLowerCase()], size: data.length, data, uploadedBy: "paper-import" }
    }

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
            const img = await tx.asset.create({ data: image(q.image), select: { id: true } })
            const sol = q.solutionImage ? await tx.asset.create({ data: image(q.solutionImage), select: { id: true } }) : null
            const data: Prisma.QuestionUncheckedCreateInput = {
                ...questionFields(q, `/api/assets/${img.id}`),
                solutionImageUrl: sol ? `/api/assets/${sol.id}` : null,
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
