import type { Metadata } from "next"
import Link from "next/link"
import {
    ArrowRight, BarChart3, BookOpenCheck, CheckCircle2, ChevronDown, Clock3, FileText, GraduationCap,
    Layers, ListChecks, Maximize2, Smartphone, Target, Timer, Trophy,
} from "lucide-react"
import { InteractiveExamPreview } from "@/components/landing/interactive-exam-preview"
import { InstitutionsSection } from "@/components/landing/institutions-section"
import { FeaturesGrid } from "@/components/landing/features-grid"
import { LicensingSection } from "@/components/landing/licensing-section"
import { formatYears, loadPyqStats, type PyqStats } from "@/lib/pyq-stats"
import { BANK_QUESTIONS, PLANS, YEARLY_SAVING, rupees } from "@/lib/subscription"

export const metadata: Metadata = {
    title: "IIT NEET Prep · Free JEE PYQs, mock tests and a test platform for coaching institutes",
    description: "Practise full JEE Main previous-year papers free. For ₹49 a month, unlock 80,000 unique questions, chapter-wise practice and mock tests. Coaching institutes run full-length mock tests with question-wise solutions, ranks and reports for their students.",
}
// Served from the cache and rebuilt in the background at most every 5 minutes,
// so visitors never wait on the database (paper counts lag by up to 5 minutes).
export const revalidate = 300

const fmt = new Intl.NumberFormat("en-IN")

export default async function Home() {
    const stats = await loadPyqStats()
    return (
        <main className="flex min-h-screen flex-col bg-white">
            <Hero stats={stats} />
            <PyqSection stats={stats} />
            <StudentPlans />
            <StudentsSection />
            <InstitutionsSection />
            <InteractiveExamPreview />
            <FeaturesGrid />
            <LicensingSection />
            <HowItWorks />
            <Faq />
            <FinalCta />
        </main>
    )
}

/* ------------------------------------------------------------------ hero */

function Hero({ stats }: { stats: PyqStats }) {
    return (
        <section className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-indigo-900 to-slate-900 text-white">
            <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-orange-500/20 blur-3xl" aria-hidden />
            <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-teal-400/10 blur-3xl" aria-hidden />
            <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:py-24">
                <div className="space-y-6">
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-orange-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-orange-400" />JEE Main PYQs · free for every aspirant
                    </span>
                    <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">
                        Practise like it&apos;s the <span className="text-orange-400">real exam.</span>
                    </h1>
                    <p className="max-w-xl text-lg text-indigo-100">
                        Solve full JEE Main previous-year papers free and check every answer with a worked solution.
                        For {rupees(PLANS.MONTHLY.amount)} a month, unlock {BANK_QUESTIONS} more unique questions and chapter-wise practice.
                        Enrolled students also take full-length mock tests here, with ranks and question-wise review.
                    </p>
                    <div className="flex flex-wrap gap-3">
                        <Link href="/pyq/signup" className="inline-flex h-12 items-center gap-2 rounded-xl bg-orange-500 px-6 text-base font-bold text-white shadow-lg shadow-orange-900/30 hover:bg-orange-600">
                            Practise PYQs free <ArrowRight className="h-5 w-5" />
                        </Link>
                        <Link href="/login" className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/30 px-6 text-base font-semibold hover:bg-white/10">
                            <GraduationCap className="h-5 w-5" />Student login
                        </Link>
                    </div>
                    <p className="flex items-center gap-2 text-sm text-indigo-200">
                        <Smartphone className="h-4 w-4 shrink-0" />Sign up with your name and mobile number, verified by OTP. No password, no fee.
                    </p>
                    <p className="text-sm text-indigo-200">
                        Run a coaching institute or school?{" "}
                        <a href="#solutions" className="font-semibold text-white underline decoration-orange-400 underline-offset-4 hover:text-orange-300">Run your tests on IIT NEET Prep →</a>
                    </p>
                </div>

                <SampleQuestion stats={stats} />
            </div>
        </section>
    )
}

/** A static picture of the test screen, with the live PYQ numbers under it. */
function SampleQuestion({ stats }: { stats: PyqStats }) {
    const shown = ["⅔ g sin θ", "½ g sin θ", "¾ g sin θ", "g sin θ"]
    return (
        <div className="space-y-3" aria-hidden>
            <div className="rounded-2xl bg-white p-5 text-slate-800 shadow-2xl shadow-black/40 ring-1 ring-white/20">
                <div className="flex items-center justify-between border-b pb-3 text-xs">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700">Physics · Rotational Motion</span>
                    <span className="flex items-center gap-1.5 font-mono font-semibold text-slate-600"><Timer className="h-3.5 w-3.5" />02:41:08</span>
                </div>
                <p className="mt-4 text-sm font-medium leading-relaxed">
                    <span className="mr-1.5 rounded bg-slate-900 px-1.5 py-0.5 text-[11px] font-bold text-white">Q14</span>
                    A uniform solid cylinder rolls without slipping down an incline of angle θ. The acceleration of its centre of mass is
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
                    {shown.map((o, i) => (
                        <div key={o} className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 ${i === 0 ? "border-emerald-400 bg-emerald-50 font-semibold text-emerald-800" : "border-slate-200"}`}>
                            <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${i === 0 ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-600"}`}>{"ABCD"[i]}</span>
                            {o}
                        </div>
                    ))}
                </div>
                <div className="mt-4 rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
                    <span className="font-semibold">Solution:</span> a = g sin θ / (1 + I/MR²) = g sin θ / (1 + ½) = ⅔ g sin θ
                </div>
            </div>
            {stats.total > 0 ? (
                <div className="grid grid-cols-3 gap-3">
                    <HeroStat value={fmt.format(stats.total)} label="PYQs" />
                    <HeroStat value={stats.papers.length ? String(stats.papers.length) : "—"} label="Full papers" />
                    <HeroStat value={formatYears(stats.years) ?? "—"} label="Years" />
                </div>
            ) : (
                <div className="grid grid-cols-3 gap-3">
                    <HeroStat value="Full" label="past papers" />
                    <HeroStat value={BANK_QUESTIONS} label="more questions" />
                    <HeroStat value="+4 / −1" label="exam marking" />
                </div>
            )}
        </div>
    )
}

function HeroStat({ value, label }: { value: string; label: string }) {
    return (
        <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-3 text-center">
            <p className="text-xl font-extrabold sm:text-2xl">{value}</p>
            <p className="text-xs text-indigo-200">{label}</p>
        </div>
    )
}

/* ------------------------------------------------------------------ PYQs */

function PyqSection({ stats }: { stats: PyqStats }) {
    const latest = stats.papers.slice(0, 6)
    return (
        <section id="pyq" className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="max-w-2xl">
                    <p className="text-sm font-bold uppercase tracking-wider text-orange-600">Previous-year questions</p>
                    <h2 className="mt-1 text-3xl font-bold text-slate-900 sm:text-4xl">Free JEE Main PYQs, as real mock tests</h2>
                    <p className="mt-2 text-slate-600">Every question is typed with proper maths, sorted by subject and chapter, and comes with a solution.</p>
                </div>
                <Link href="/pyq" className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline">
                    See the PYQ library <ArrowRight className="h-4 w-4" />
                </Link>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-3">
                <Feature icon={FileText} tone="orange" title="Full year-wise papers" text="Attempt a complete past paper: 75 questions, 3 hours, Physics, Chemistry and Maths." />
                <Feature icon={Layers} tone="indigo" title="Chapter-wise sets" text={`Pick the chapters you're revising and get a set of 10–30 questions, new ones first. Part of the ${rupees(PLANS.MONTHLY.amount)}/month subscription.`} />
                <Feature icon={BookOpenCheck} tone="emerald" title="Practice or Test mode" text="Untimed with instant answers and solutions, or timed with +4 / −1 marking like the CBT." />
            </div>

            <div className="mt-10 rounded-3xl border bg-slate-50 p-5 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-lg font-bold text-slate-900">{latest.length ? "Latest papers" : "Papers"}</h3>
                    {stats.subjects.length > 0 && (
                        <p className="text-sm text-slate-600">{stats.subjects.slice(0, 3).map(s => `${s.name} ${fmt.format(s.count)}`).join(" · ")}{stats.chapters ? ` · ${stats.chapters} chapters` : ""}</p>
                    )}
                </div>
                {latest.length === 0 ? (
                    <p className="mt-4 rounded-2xl border border-dashed bg-white p-6 text-center text-slate-600">
                        Papers are being added. Sign up now and they&apos;ll appear in your dashboard as soon as they&apos;re live.
                    </p>
                ) : (
                    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {latest.map(p => (
                            <Link key={p.id} href="/pyq/signup" className="group flex items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3 shadow-sm transition hover:border-orange-300 hover:shadow">
                                <div className="min-w-0">
                                    <p className="truncate font-semibold text-slate-900">{p.exam} {p.year}{p.session ? ` · ${p.session}` : ""}</p>
                                    <p className="text-xs text-slate-500">{p._count.questions} questions</p>
                                </div>
                                <Target className="h-5 w-5 shrink-0 text-orange-500 transition group-hover:scale-110" />
                            </Link>
                        ))}
                    </div>
                )}
                <div className="mt-6 flex flex-wrap gap-3">
                    <Link href="/pyq/signup" className="inline-flex h-11 items-center gap-2 rounded-xl bg-orange-500 px-5 font-bold text-white hover:bg-orange-600">
                        Sign up free <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link href="/pyq/login" className="inline-flex h-11 items-center rounded-xl border bg-white px-5 font-semibold text-slate-700 hover:bg-slate-100">
                        I already have an account
                    </Link>
                </div>
            </div>
        </section>
    )
}

/* ------------------------------------------------------------ students */

function StudentsSection() {
    const items = [
        { icon: ListChecks, title: "Full-length mock tests", text: "JEE Main pattern mocks set by your institute for your batch, open from your dashboard." },
        { icon: Maximize2, title: "Exam-like test screen", text: "Question palette, mark for review, section switching and a running timer, one question per screen." },
        { icon: CheckCircle2, title: "Question-wise solutions", text: "After you submit: your answer, the correct one and a worked solution for every question." },
        { icon: Trophy, title: "Ranks & reports", text: "Your score, rank in the batch, accuracy and time per question, subject by subject." },
    ]
    return (
        <section id="students" className="scroll-mt-24 bg-gradient-to-b from-indigo-50/60 to-white py-16 sm:py-20">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
                <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.4fr]">
                    <div className="space-y-4">
                        <p className="text-sm font-bold uppercase tracking-wider text-indigo-600">For enrolled students</p>
                        <h2 className="text-3xl font-bold text-slate-900 sm:text-4xl">Your mock tests, results and solutions in one place</h2>
                        <p className="text-slate-600">Log in with the account your coaching institute gave you to see the tests for your batch, attempt them on the exam-style screen, and review every question afterwards.</p>
                        <Link href="/login" className="inline-flex h-11 items-center gap-2 rounded-xl bg-indigo-600 px-5 font-bold text-white hover:bg-indigo-700">
                            Student login <ArrowRight className="h-4 w-4" />
                        </Link>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        {items.map(i => <Feature key={i.title} icon={i.icon} tone="indigo" title={i.title} text={i.text} />)}
                    </div>
                </div>
            </div>
        </section>
    )
}

/* ------------------------------------------------------- student plans */

function StudentPlans() {
    const free = ["Every published JEE Main previous-year paper", "Practice mode and timed test mode", "Solutions, accuracy and time per question"]
    const paid = ["Everything in Free", `${BANK_QUESTIONS} unique questions beyond PYQs`, "Chapter-wise practice from PYQs and the question bank", "Full-length mock tests from our institute test series"]
    return (
        <section id="plans" className="scroll-mt-24 bg-slate-50 py-16 sm:py-20">
            <div className="mx-auto max-w-5xl px-4 sm:px-6">
                <div className="text-center">
                    <p className="text-sm font-bold uppercase tracking-wider text-orange-600">Plans for students</p>
                    <h2 className="mt-1 text-3xl font-bold text-slate-900 sm:text-4xl">Start free. Go further for {rupees(PLANS.MONTHLY.amount)} a month.</h2>
                    <p className="mx-auto mt-2 max-w-2xl text-slate-600">Full PYQ papers are free for everyone. Subscribe for {BANK_QUESTIONS} unique questions beyond PYQs, chapter-wise practice and full mock tests.</p>
                </div>
                <div className="mt-10 grid gap-5 md:grid-cols-2">
                    <div className="flex flex-col rounded-3xl border bg-white p-6 shadow-sm sm:p-8">
                        <p className="text-sm font-bold uppercase tracking-wide text-slate-500">Free</p>
                        <p className="mt-2 text-4xl font-extrabold text-slate-900">{rupees(0)}</p>
                        <p className="text-sm text-slate-500">Full previous-year papers, forever free</p>
                        <PlanList items={free} />
                        <Link href="/pyq/signup" className="mt-auto inline-flex h-11 items-center justify-center rounded-xl border-2 border-slate-900 font-bold text-slate-900 hover:bg-slate-900 hover:text-white">Sign up free</Link>
                    </div>
                    <div className="relative flex flex-col rounded-3xl border-2 border-indigo-600 bg-white p-6 shadow-xl shadow-indigo-100 sm:p-8">
                        <span className="absolute -top-3 left-6 rounded-full bg-indigo-600 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white">Student subscription</span>
                        <p className="text-sm font-bold uppercase tracking-wide text-indigo-600">{BANK_QUESTIONS} questions + chapter-wise + mocks</p>
                        <p className="mt-2 text-4xl font-extrabold text-slate-900">{rupees(PLANS.MONTHLY.amount)}<span className="text-lg font-semibold text-slate-500">/month</span></p>
                        <p className="text-sm text-slate-600">or <b>{rupees(PLANS.YEARLY.amount)}/year</b> <span className="ml-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">save {rupees(YEARLY_SAVING)}</span></p>
                        <PlanList items={paid} />
                        <Link href="/pyq/signup" className="mt-auto inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 font-bold text-white hover:bg-indigo-700">Sign up, then subscribe <ArrowRight className="h-4 w-4" /></Link>
                        <p className="mt-2 text-center text-xs text-slate-500">Pay by UPI (Google Pay, PhonePe, Paytm, BHIM). Access starts once your payment is confirmed.</p>
                    </div>
                </div>
                <p className="mt-6 text-center text-sm text-slate-600">Running a coaching institute or school? <a href="#pricing" className="font-semibold text-indigo-600 hover:underline">See institute plans</a></p>
            </div>
        </section>
    )
}

function PlanList({ items }: { items: string[] }) {
    return (
        <ul className="my-6 space-y-2.5">
            {items.map(i => <li key={i} className="flex items-start gap-2 text-sm text-slate-700"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />{i}</li>)}
        </ul>
    )
}

/* -------------------------------------------------------------- steps */

function HowItWorks() {
    const steps = [
        { icon: Smartphone, title: "Sign up free", text: "Name and mobile number, verified with an OTP." },
        { icon: Layers, title: "Choose what to solve", text: "A full past paper free, or chapter-wise sets with a subscription." },
        { icon: Clock3, title: "Practice or test", text: "Untimed with instant answers, or timed like the exam." },
        { icon: BarChart3, title: "Review & improve", text: "Solutions, accuracy and time spent on every question." },
    ]
    return (
        <section className="bg-slate-50 py-16">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
                <h2 className="text-center text-3xl font-bold text-slate-900">Start practising in a minute</h2>
                <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {steps.map((s, i) => (
                        <li key={s.title} className="rounded-2xl border bg-white p-5 shadow-sm">
                            <div className="mb-3 flex items-center gap-3">
                                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-orange-500 text-sm font-bold text-white">{i + 1}</span>
                                <s.icon className="h-5 w-5 text-orange-500" />
                            </div>
                            <p className="font-semibold text-slate-900">{s.title}</p>
                            <p className="mt-1 text-sm text-slate-600">{s.text}</p>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    )
}

/* ---------------------------------------------------------------- FAQ */

const FAQS = [
    { q: "Is it really free?", a: `Yes. Full previous-year papers are free for every student: sign up with your name and mobile number and start solving, with no fee. Chapter-wise practice, ${BANK_QUESTIONS} more unique questions and full mock tests come with a subscription of ${rupees(PLANS.MONTHLY.amount)} a month or ${rupees(PLANS.YEARLY.amount)} a year.` },
    { q: "What do I get with a subscription, and how do I pay?", a: `${BANK_QUESTIONS} unique questions beyond PYQs, chapter-wise practice (from PYQs and the question bank) and the full-length mock tests from our institute test series, timed like the exam with worked solutions. Pay ${rupees(PLANS.MONTHLY.amount)}/month or ${rupees(PLANS.YEARLY.amount)}/year by UPI from the Subscription page after you sign up, then enter your UPI transaction ID. Access starts as soon as the payment is confirmed. Full PYQ papers stay free either way.` },
    { q: "Which exams do the PYQs cover?", a: "The free library covers JEE Main previous-year questions in Physics, Chemistry and Mathematics. New papers are added to it over time." },
    { q: "What is the difference between Practice and Test mode?", a: "Practice mode has no timer and shows the answer and solution as soon as you mark an option. Test mode runs on the exam timer with JEE Main marking (+4 / −1) and shows your score, accuracy and solutions at the end." },
    { q: "Why do I need an OTP to sign up?", a: "The OTP confirms the mobile number is yours. It is also how you log in later, so you never need a password." },
    { q: "My coaching institute uses IIT NEET Prep. How do I log in?", a: "Use Student login with the email and password your institute gave you. Your batch's mock tests, results and solutions are on your dashboard." },
    { q: "Can I see where I went wrong after a mock test?", a: "Yes. After you submit, every question shows your answer, the correct answer, the time you spent and a worked solution." },
]

const INSTITUTE_FAQS = [
    { q: "How does the institutional license subscription work?", a: "Our licensing model is tailored for institutions (coaching centers, schools, colleges) with transparent fixed tiers or custom campus-wide quotas. Unlike legacy software that charges per test taken, IIT NEET Prep allows unlimited tests and attempts within your enrolled student quota. Annual plans receive a 20% institutional discount." },
    { q: "Can we import our existing questions from CSV or PDF files?", a: "Yes! IIT NEET Prep includes a high-speed bulk ingestion engine. You can upload questions in bulk using standard CSV spreadsheets or PDF question papers. The system automatically extracts question statements, choices (A, B, C, D), answer keys, LaTeX math notation, and diagram attachments." },
    { q: "How does the Anti-Cheat Proctoring prevent student cheating?", a: "IIT NEET Prep operates an in-browser secure sandbox. When a student starts an exam, fullscreen mode is strictly enforced. The platform immediately logs window defocus, tab switching, and copy-paste attempts. Administrators can configure maximum allowable warnings before a test is automatically locked or submitted." },
    { q: "Can we schedule tests for specific batches with strict start/end times?", a: "Yes. Tests can be assigned to individual batches (e.g., 'Morning JEE Super-30' or 'Section 12-A'). You can configure an exact Start Time, End Time, and Test Duration window. You can also toggle whether students see instant results or whether scores remain hidden until the review window ends." },
    { q: "Do you support offline physical exams if our campus lacks enough computers?", a: "Absolutely. IIT NEET Prep features a dedicated Printable Test Mode. With one click, teachers can generate a clean, publication-ready PDF question paper formatted for print, accompanied by a separate instructor answer key and OMR evaluation sheet." },
    { q: "Can teachers and faculty members have delegated access without full admin rights?", a: "Yes. IIT NEET Prep includes a multi-tiered role architecture: Admins manage institute courses, subjects, and licenses; Teachers are assigned specific batches and subjects to upload questions, create homework tests, and conduct performance reviews; Students only see their enrolled tests and personal progress cards." },
]

function Faq() {
    return (
        <section id="faq" className="scroll-mt-24 mx-auto w-full max-w-3xl px-4 py-16 sm:px-6 sm:py-20">
            <h2 className="text-center text-3xl font-bold text-slate-900">Frequently asked questions</h2>
            <FaqGroup title="For students" items={FAQS} />
            <FaqGroup title="For coaching institutes & schools" items={INSTITUTE_FAQS} />
        </section>
    )
}

function FaqGroup({ title, items }: { title: string; items: { q: string; a: string }[] }) {
    return (
        <div className="mt-8">
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-500">{title}</h3>
            <div className="divide-y rounded-2xl border bg-white shadow-sm">
                {items.map(f => (
                    <details key={f.q} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-slate-900">
                            {f.q}
                            <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition group-open:rotate-180" />
                        </summary>
                        <p className="mt-2 text-slate-600">{f.a}</p>
                    </details>
                ))}
            </div>
        </div>
    )
}

/* ---------------------------------------------------------------- CTA */

function FinalCta() {
    return (
        <section className="mx-auto mb-16 w-full max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col items-center gap-4 rounded-3xl bg-gradient-to-r from-orange-500 to-pink-500 px-6 py-10 text-center text-white sm:px-12">
                <h2 className="text-3xl font-bold">Every PYQ you solve is a pattern you won&apos;t miss.</h2>
                <p className="max-w-xl text-orange-50">Create your free account in under a minute and start with any past paper.</p>
                <div className="flex flex-wrap justify-center gap-3">
                    <Link href="/pyq/signup" className="inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 font-bold text-orange-600 hover:bg-orange-50">
                        Practise PYQs free <ArrowRight className="h-5 w-5" />
                    </Link>
                    <Link href="/login" className="inline-flex h-12 items-center rounded-xl border border-white/50 px-6 font-semibold hover:bg-white/10">
                        Student login
                    </Link>
                </div>
            </div>
        </section>
    )
}

/* ------------------------------------------------------------ shared */

const TONES = {
    orange: "bg-orange-50 text-orange-600",
    indigo: "bg-indigo-50 text-indigo-600",
    emerald: "bg-emerald-50 text-emerald-600",
} as const

function Feature({ icon: Icon, title, text, tone }: { icon: typeof Timer; title: string; text: string; tone: keyof typeof TONES }) {
    return (
        <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${TONES[tone]}`}><Icon className="h-5 w-5" /></span>
            <p className="mt-3 font-semibold text-slate-900">{title}</p>
            <p className="mt-1 text-sm text-slate-600">{text}</p>
        </div>
    )
}
