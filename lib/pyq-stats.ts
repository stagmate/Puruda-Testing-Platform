// Live numbers for the free PYQ library, shown on the home page and /pyq.
import { db } from "@/lib/db"
import { PUBLISHED_PYQ } from "@/lib/practice-server"

export type PyqStats = Awaited<ReturnType<typeof loadPyqStats>>

export async function loadPyqStats() {
    try {
        const [papers, bySubject, subjects] = await Promise.all([
            db.pyqPaper.findMany({ where: { isPublished: true }, select: { id: true, title: true, year: true, exam: true, session: true, _count: { select: { questions: true } } }, orderBy: [{ year: "desc" }, { session: "asc" }] }),
            db.question.groupBy({ by: ["subjectId"], where: PUBLISHED_PYQ, _count: true }),
            db.subject.findMany({ select: { id: true, name: true } }),
        ])
        const chapters = await db.question.groupBy({ by: ["chapterId"], where: { ...PUBLISHED_PYQ, chapterId: { not: null } } })
        const name = new Map(subjects.map(s => [s.id, s.name]))
        return {
            papers,
            total: bySubject.reduce((n, r) => n + r._count, 0),
            chapters: chapters.length,
            subjects: bySubject.map(r => ({ name: (r.subjectId && name.get(r.subjectId)) || "Other", count: r._count })).sort((a, b) => b.count - a.count),
            years: papers.length ? [Math.min(...papers.map(p => p.year)), Math.max(...papers.map(p => p.year))] as [number, number] : null,
        }
    } catch {
        return { papers: [], total: 0, chapters: 0, subjects: [], years: null }
    }
}

export function formatYears(years: [number, number] | null) {
    if (!years) return null
    return years[0] === years[1] ? String(years[0]) : `${years[0]}–${years[1]}`
}
