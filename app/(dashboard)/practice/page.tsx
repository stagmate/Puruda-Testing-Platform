"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { BookOpenCheck, Timer, FileText, Layers, Loader2, Target, CheckCircle2, Crown, Lock, Library, ArrowRight, CalendarClock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { CHAPTER_SET_SIZES, chapterTestMinutes, type PracticeMode } from "@/lib/pyq"
import { cn } from "@/lib/utils"
import { AttemptList, type AttemptRow } from "@/components/pyq/attempt-list"
import { BANK_QUESTIONS, PLANS, rupees } from "@/lib/subscription"

type Paper = { id: string; exam: string; year: number; session: string; title: string; duration: number; questions: number; bestPercent: number | null }
type Chapter = { id: string | null; name: string; questions: number; attempted: number }
type Subject = { id: string; name: string; questions: number; chapters: Chapter[] }
type Mock = { id: string; title: string; duration: number; startTime: string | null; endTime: string | null; questions: number; bestPercent: number | null }
type Premium = { activeUntil: string | null; mocks: Mock[]; bank: Subject[] }
type Catalog = { stats: { papers: number; questions: number; attempted: number; tests: number }; papers: Paper[]; subjects: Subject[]; premium: Premium; recent: AttemptRow[] }
type Tab = "papers" | "chapters" | "mocks" | "bank"

const date = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })

export default function PracticeHome() {
    const router = useRouter()
    const { data: session } = useSession()
    const [catalog, setCatalog] = useState<Catalog | null>(null)
    const [error, setError] = useState("")
    const [tab, setTab] = useState<Tab>("papers")
    const [starting, setStarting] = useState<string | null>(null)

    useEffect(() => {
        fetch("/api/practice/catalog")
            .then(async r => { if (!r.ok) throw new Error(await r.text()); return r.json() })
            .then(setCatalog)
            .catch(e => setError(e instanceof Error && e.message ? e.message : "Couldn't load the practice library"))
    }, [])

    const start = async (key: string, body: Record<string, unknown>) => {
        setStarting(key)
        setError("")
        const res = await fetch("/api/practice/attempts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null)
        if (!res?.ok) { setStarting(null); return setError((await res?.text()) || "Couldn't start. Please try again.") }
        const { id } = await res.json()
        router.push(`/practice/attempt/${id}`)
    }

    const firstName = session?.user?.name?.split(" ")[0]

    return (
        <div className="w-full space-y-6 p-4 pb-24 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{firstName ? `Hi ${firstName}, ready to practise?` : "PYQ practice"}</h1>
                    <p className="mt-1 text-sm text-slate-500">Full JEE previous-year papers are free. Subscribers also get chapter-wise practice, {BANK_QUESTIONS} more questions and mock tests.</p>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Tile icon={FileText} label="Full papers" value={catalog?.stats.papers} />
                <Tile icon={Target} label="PYQs available" value={catalog?.stats.questions} />
                <Tile icon={CheckCircle2} label="PYQs you've solved" value={catalog?.stats.attempted} />
                <Tile icon={Timer} label="Sets completed" value={catalog?.stats.tests} />
            </div>

            {catalog && <PremiumBanner until={catalog.premium.activeUntil} />}

            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}

            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1 sm:inline-grid sm:grid-cols-4">
                {([["papers", FileText, "Full PYQ papers", false], ["chapters", Layers, "Chapter-wise PYQs", true], ["mocks", Crown, "Mock tests", true], ["bank", Library, "Question bank", true]] as const).map(([k, Icon, label, paid]) => (
                    <button key={k} type="button" onClick={() => setTab(k)} aria-pressed={tab === k}
                        className={cn("flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition", tab === k ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600 hover:text-slate-900")}>
                        <Icon className={cn("h-4 w-4", paid && "text-orange-500")} />{label}
                    </button>
                ))}
            </div>

            {!catalog ? (
                <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
            ) : tab === "papers" ? (
                <Papers papers={catalog.papers} starting={starting} onStart={(p, mode) => start(`${p.id}:${mode}`, { kind: "PAPER", paperId: p.id, mode })} />
            ) : tab === "chapters" ? (
                <>
                    {!catalog.premium.activeUntil && <Locked what="Chapter-wise PYQ practice" />}
                    <Chapters subjects={catalog.subjects} locked={!catalog.premium.activeUntil} starting={starting} onStart={(ids, count, mode) => start(`chapters:${mode}`, { kind: "CHAPTER", chapterIds: ids, count, mode })} />
                </>
            ) : tab === "mocks" ? (
                <Mocks mocks={catalog.premium.mocks} unlocked={!!catalog.premium.activeUntil} starting={starting} onStart={(m, mode) => start(`${m.id}:${mode}`, { kind: "MOCK", testId: m.id, mode })} />
            ) : (
                <>
                    {!catalog.premium.activeUntil && <Locked what={`Chapter-wise practice from ${BANK_QUESTIONS} unique questions beyond PYQs`} />}
                    <Chapters subjects={catalog.premium.bank} noun="questions" locked={!catalog.premium.activeUntil} empty="No question-bank questions yet. Check back soon." starting={starting} onStart={(ids, count, mode) => start(`bank:${mode}`, { kind: "BANK", chapterIds: ids, count, mode })} busyKey="bank" />
                </>
            )}

            {catalog && catalog.recent.length > 0 && (
                <section className="space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-semibold text-slate-900">Recent attempts</h2>
                        <Link href="/practice/attempts" className="text-sm font-medium text-indigo-600 hover:underline">See all</Link>
                    </div>
                    <AttemptList attempts={catalog.recent} />
                </section>
            )}
        </div>
    )
}

function Tile({ icon: Icon, label, value }: { icon: typeof Timer; label: string; value: number | undefined }) {
    return (
        <div className="rounded-xl border bg-white p-4 shadow-sm">
            <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500"><Icon className="h-4 w-4" />{label}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{value ?? "—"}</p>
        </div>
    )
}

function ModeButtons({ busyKey, starting, onPick, disabled }: { busyKey: string; starting: string | null; onPick: (m: PracticeMode) => void; disabled?: boolean }) {
    return (
        <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => onPick("PRACTICE")} disabled={!!starting || disabled} className="border-emerald-300 text-emerald-700 hover:bg-emerald-50">
                {starting === `${busyKey}:PRACTICE` ? <Loader2 className="h-4 w-4 animate-spin" /> : <BookOpenCheck className="h-4 w-4" />}Practice
            </Button>
            <Button onClick={() => onPick("TEST")} disabled={!!starting || disabled} className="bg-indigo-600 hover:bg-indigo-700">
                {starting === `${busyKey}:TEST` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Timer className="h-4 w-4" />}Take test
            </Button>
        </div>
    )
}

function Papers({ papers, starting, onStart }: { papers: Paper[]; starting: string | null; onStart: (p: Paper, m: PracticeMode) => void }) {
    const years = useMemo(() => {
        const m = new Map<number, Paper[]>()
        for (const p of papers) m.set(p.year, [...(m.get(p.year) ?? []), p])
        return [...m.entries()]
    }, [papers])
    if (papers.length === 0) return <Empty text="No papers have been published yet. Check back soon." />
    return (
        <div className="space-y-6">
            {years.map(([year, list]) => (
                <section key={year} className="space-y-2">
                    <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">{year}</h2>
                    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                        {list.map(p => (
                            <div key={p.id} className="flex flex-col gap-3 rounded-xl border bg-white p-4 shadow-sm">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="font-semibold text-slate-900">{p.exam}</p>
                                        <p className="text-sm text-slate-600">{p.session || p.title}</p>
                                    </div>
                                    {p.bestPercent !== null && <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">Best {p.bestPercent}%</span>}
                                </div>
                                <p className="text-xs text-slate-500">{p.questions} questions · {p.duration} min in test mode</p>
                                <ModeButtons busyKey={p.id} starting={starting} onPick={m => onStart(p, m)} />
                            </div>
                        ))}
                    </div>
                </section>
            ))}
        </div>
    )
}

function Chapters({ subjects, starting, onStart, noun = "PYQs", locked = false, empty = "No chapter-wise questions yet. Check back soon.", busyKey = "chapters" }: {
    subjects: Subject[]; starting: string | null; onStart: (ids: string[], count: number, mode: PracticeMode) => void
    noun?: string; locked?: boolean; empty?: string; busyKey?: string
}) {
    const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "")
    const [chosen, setChosen] = useState<Set<string>>(new Set())
    const [count, setCount] = useState<number>(15)
    if (subjects.length === 0) return <Empty text={empty} />
    const subject = subjects.find(s => s.id === subjectId) ?? subjects[0]
    const chapters = subject.chapters.filter((c): c is Chapter & { id: string } => !!c.id)
    const available = subjects.flatMap(s => s.chapters).filter(c => c.id && chosen.has(c.id)).reduce((n, c) => n + c.questions, 0)
    const toggle = (id: string) => setChosen(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
                {subjects.map(s => (
                    <button key={s.id} type="button" onClick={() => setSubjectId(s.id)} aria-pressed={s.id === subject.id}
                        className={cn("rounded-full border px-4 py-1.5 text-sm font-semibold transition", s.id === subject.id ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300")}>
                        {s.name} <span className="opacity-70">{s.questions}</span>
                    </button>
                ))}
            </div>

            <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                {chapters.map(c => {
                    const pct = c.questions ? Math.round((c.attempted / c.questions) * 100) : 0
                    const on = chosen.has(c.id)
                    return (
                        <label key={c.id} className={cn("flex cursor-pointer items-start gap-3 rounded-xl border bg-white p-3 shadow-sm transition", on ? "border-indigo-400 ring-2 ring-indigo-100" : "hover:border-slate-300")}>
                            <Checkbox checked={on} onCheckedChange={() => toggle(c.id)} className="mt-0.5" aria-label={c.name} />
                            <div className="min-w-0 flex-1">
                                <p className="font-medium text-slate-900">{c.name}</p>
                                <p className="text-xs text-slate-500">{c.questions} {noun} · {c.attempted} solved</p>
                                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} /></div>
                            </div>
                        </label>
                    )
                })}
            </div>

            {/* Set builder, pinned to the bottom of the screen */}
            <div className="sticky bottom-0 z-20 -mx-4 flex flex-col gap-3 border-t bg-white/95 px-4 py-3 shadow-[0_-4px_12px_-6px_rgba(15,23,42,0.15)] backdrop-blur sm:-mx-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:pr-24">
                <div className="text-sm text-slate-700">
                    <b>{chosen.size}</b> chapter{chosen.size === 1 ? "" : "s"} chosen{chosen.size > 0 && <> · {available} {noun}</>}
                    {chosen.size > 0 && <button type="button" onClick={() => setChosen(new Set())} className="ml-2 text-xs text-slate-500 underline">Clear</button>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-1.5 text-sm text-slate-600">
                        Questions
                        <select value={count} onChange={e => setCount(Number(e.target.value))} className="h-9 rounded-md border bg-white px-2 text-sm" aria-label="Questions in the set">
                            {CHAPTER_SET_SIZES.map(n => <option key={n} value={n}>{n}</option>)}
                        </select>
                    </label>
                    <span className="hidden text-xs text-slate-500 sm:inline">Test: {chapterTestMinutes(Math.min(count, available || count))} min</span>
                    <div className="w-full sm:w-64">{locked
                        ? <Link href="/practice/premium" className="flex h-9 items-center justify-center gap-2 rounded-md bg-orange-500 px-4 text-sm font-semibold text-white hover:bg-orange-600"><Lock className="h-4 w-4" />Subscribe to start</Link>
                        : <ModeButtons busyKey={busyKey} starting={starting} disabled={chosen.size === 0} onPick={m => onStart([...chosen], count, m)} />}</div>
                </div>
            </div>
        </div>
    )
}

function Empty({ text }: { text: string }) {
    return <p className="rounded-xl border border-dashed bg-white p-8 text-center text-sm text-slate-500">{text}</p>
}

/** Subscription status, or what subscribing unlocks. */
function PremiumBanner({ until }: { until: string | null }) {
    if (until) {
        return (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                <span className="flex items-center gap-2"><Crown className="h-4 w-4 text-emerald-600" />Subscription active until <b>{new Date(until).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}</b>: chapter-wise practice, the question bank and mock tests are unlocked.</span>
                <Link href="/practice/premium" className="font-semibold text-emerald-700 hover:underline">Manage</Link>
            </div>
        )
    }
    return (
        <div className="flex flex-col gap-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-4 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div>
                <p className="flex items-center gap-2 font-bold"><Crown className="h-5 w-5 text-amber-300" />Unlock {BANK_QUESTIONS} more questions, chapter-wise practice and mock tests</p>
                <p className="mt-1 text-sm text-indigo-100">Just {rupees(PLANS.MONTHLY.amount)}/month or {rupees(PLANS.YEARLY.amount)}/year. Full PYQ papers stay free.</p>
            </div>
            <Link href="/practice/premium" className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-4 text-sm font-bold text-indigo-700 hover:bg-indigo-50">
                Subscribe <ArrowRight className="h-4 w-4" />
            </Link>
        </div>
    )
}

function Locked({ what }: { what: string }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-900">
            <span className="flex items-center gap-2"><Lock className="h-4 w-4" />{what}: available with a subscription ({rupees(PLANS.MONTHLY.amount)}/month or {rupees(PLANS.YEARLY.amount)}/year).</span>
            <Link href="/practice/premium" className="font-semibold text-orange-700 hover:underline">Subscribe</Link>
        </div>
    )
}

function Mocks({ mocks, unlocked, starting, onStart }: { mocks: Mock[]; unlocked: boolean; starting: string | null; onStart: (m: Mock, mode: PracticeMode) => void }) {
    // When the page opened: good enough to tell "opens later" from "open now".
    const [now] = useState(() => Date.now())
    if (mocks.length === 0) return <Empty text="No mock tests are open for subscribers right now. New ones are added regularly." />
    return (
        <div className="space-y-3">
            {!unlocked && <Locked what="Full-length mock tests with solutions" />}
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {mocks.map(m => {
                    const opensLater = !!m.startTime && new Date(m.startTime).getTime() > now
                    return (
                        <div key={m.id} className="flex flex-col gap-3 rounded-xl border bg-white p-4 shadow-sm">
                            <div className="flex items-start justify-between gap-2">
                                <p className="font-semibold text-slate-900">{m.title}</p>
                                {m.bestPercent !== null && <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">Best {m.bestPercent}%</span>}
                            </div>
                            <p className="text-xs text-slate-500">{m.questions} questions · {m.duration} min in test mode{m.endTime ? ` · open until ${date(m.endTime)}` : ""}</p>
                            {opensLater ? (
                                <p className="flex items-center gap-2 rounded-md bg-blue-50 px-3 py-2 text-sm font-medium text-blue-800"><CalendarClock className="h-4 w-4" />Opens {date(m.startTime!)}</p>
                            ) : unlocked ? (
                                <ModeButtons busyKey={m.id} starting={starting} onPick={mode => onStart(m, mode)} />
                            ) : (
                                <Link href="/practice/premium" className="flex h-9 items-center justify-center gap-2 rounded-md bg-orange-500 text-sm font-semibold text-white hover:bg-orange-600"><Lock className="h-4 w-4" />Subscribe to unlock</Link>
                            )}
                        </div>
                    )
                })}
            </div>
        </div>
    )
}
