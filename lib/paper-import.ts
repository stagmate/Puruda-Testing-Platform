// Imports a printed paper (question images + answer key) into the question
// bank and builds a test from it. Papers live in prisma/seed-data/<name>/ as a
// manifest.json plus image files, and are imported at deploy time by
// scripts/import-papers.ts.
//
// manifest.json:
// {
//   "format": "puruda-paper", "version": 1,
//   "examTag": "PTS JEE full mock 1",           // saved on every question
//   "test": { "title": "JEE MOCK 1", "duration": 180, "marking": "JEE_MAIN", "type": "MOCK",
//             "batchMatch": "regex", "batchExclude": "regex" },  // batches by batch or course name
//   "questions": [{ "number": 1, "subject": "Mathematics", "chapter": "Straight Lines",
//                   "type": "SINGLE" | "MULTIPLE" | "INTEGER", "correct": "B" | "A,C" | "506",
//                   "options": ["(A)", "(B)", "(C)", "(D)"], "image": "q01.webp", "solutionImage": "s01.webp" }]
// }

import { normalizeQuestion, type QuestionFields } from "@/lib/question-input"
import { isMarkingPreset, type MarkingPreset } from "@/lib/marking"

export type PaperQuestion = {
    number: number
    subject: string
    chapter: string | null
    type: string
    correct: string
    options: string[]
    image: string
    solutionImage: string | null
}

export type PaperManifest = {
    examTag: string
    test: { title: string; duration: number; marking: MarkingPreset; type: string; batchMatch: RegExp | null; batchExclude: RegExp | null }
    questions: PaperQuestion[]
}

const IMAGE_FILE = /^[\w.-]+\.(webp|png|jpe?g)$/i

/** Validates a manifest; every question is checked with the same rules as the question editor. */
export function readManifest(raw: unknown): { manifest?: PaperManifest; problems: string[] } {
    const m = raw as Record<string, unknown> | null
    if (!m || m.format !== "puruda-paper" || m.version !== 1) return { problems: ["Not a puruda-paper v1 manifest"] }
    const problems: string[] = []
    const examTag = typeof m.examTag === "string" ? m.examTag.trim() : ""
    if (!examTag) problems.push("examTag is required")
    const t = (m.test ?? {}) as Record<string, unknown>
    const title = typeof t.title === "string" ? t.title.trim() : ""
    if (!title) problems.push("test.title is required")
    const duration = Number(t.duration)
    if (!(Number.isInteger(duration) && duration > 0 && duration <= 600)) problems.push("test.duration must be 1–600 minutes")
    const marking = isMarkingPreset(t.marking) ? t.marking : "STANDARD"
    const regex = (v: unknown) => (typeof v === "string" && v ? new RegExp(v, "i") : null)

    const questions: PaperQuestion[] = []
    const list = Array.isArray(m.questions) ? m.questions : []
    if (list.length === 0) problems.push("No questions")
    list.forEach((item: unknown, i: number) => {
        const q = (item ?? {}) as Record<string, unknown>
        const where = `Question ${q.number ?? i + 1}`
        const pq: PaperQuestion = {
            number: Number(q.number),
            subject: typeof q.subject === "string" ? q.subject.trim() : "",
            chapter: typeof q.chapter === "string" && q.chapter.trim() ? q.chapter.trim() : null,
            type: String(q.type ?? "SINGLE").toUpperCase(),
            correct: String(q.correct ?? "").trim(),
            options: Array.isArray(q.options) ? q.options.map(String) : [],
            image: String(q.image ?? ""),
            solutionImage: typeof q.solutionImage === "string" && q.solutionImage ? q.solutionImage : null,
        }
        if (!Number.isInteger(pq.number)) return void problems.push(`${where}: number is required`)
        if (!pq.subject) return void problems.push(`${where}: subject is required`)
        if (!IMAGE_FILE.test(pq.image) || (pq.solutionImage && !IMAGE_FILE.test(pq.solutionImage))) return void problems.push(`${where}: bad image file name`)
        const { error } = normalizeQuestion(questionInput(pq, "/api/assets/pending"))
        if (error) return void problems.push(`${where}: ${error}`)
        questions.push(pq)
    })
    const numbers = questions.map(q => q.number)
    if (new Set(numbers).size !== numbers.length) problems.push("Question numbers repeat")
    if (problems.length) return { problems }
    return {
        problems,
        manifest: {
            examTag,
            test: { title, duration, marking, type: typeof t.type === "string" ? t.type : "MOCK", batchMatch: regex(t.batchMatch), batchExclude: regex(t.batchExclude) },
            questions: questions.sort((a, b) => a.number - b.number),
        },
    }
}

/** What normalizeQuestion expects for one paper question (the content is in the image). */
export function questionInput(q: PaperQuestion, imageUrl: string) {
    return { type: q.type, text: "", imageUrl, options: q.type === "INTEGER" ? [] : q.options, correct: q.correct, difficulty: "INTERMEDIATE" }
}

export function questionFields(q: PaperQuestion, imageUrl: string): QuestionFields {
    const { fields, error } = normalizeQuestion(questionInput(q, imageUrl))
    if (!fields) throw new Error(`Question ${q.number}: ${error}`)
    return fields
}

/** Batches the test is for: batch or course name matches, and isn't excluded. */
export function matchBatches<B extends { name: string; course: { name: string } | null }>(batches: B[], match: RegExp | null, exclude: RegExp | null): B[] {
    if (!match) return []
    return batches.filter(b => {
        const names = `${b.name} ${b.course?.name ?? ""}`
        return match.test(names) && !(exclude && exclude.test(names))
    })
}

/** Subject names are matched loosely ("Maths" = "Mathematics"). */
export function sameSubject(a: string, b: string) {
    const norm = (s: string) => {
        const x = s.trim().toLowerCase()
        return x === "maths" || x === "math" ? "mathematics" : x
    }
    return norm(a) === norm(b)
}
