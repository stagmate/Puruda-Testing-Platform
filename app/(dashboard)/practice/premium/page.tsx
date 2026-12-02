"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import QRCode from "qrcode"
import { ArrowLeft, CheckCircle2, Clock3, Copy, Crown, Layers, Library, Loader2, Smartphone, Timer, XCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { BANK_QUESTIONS, PLANS, YEARLY_SAVING, rupees, upiPayLink, type PlanKey } from "@/lib/subscription"
import { cn } from "@/lib/utils"

type Request = { id: string; plan: string; amount: number; status: string; utr: string | null; note: string | null; startsAt: string | null; endsAt: string | null; createdAt: string }
type State = { payment: { upiId: string | null; payee: string }; activeUntil: string | null; pending: Request | null; history: Request[] }

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })

export default function PremiumPage() {
    const [state, setState] = useState<State | null>(null)
    const [error, setError] = useState("")
    const load = useCallback(() => fetch("/api/subscription").then(r => (r.ok ? r.json() : Promise.reject())), [])
    const apply = useCallback((s: State) => setState(s), [])
    useEffect(() => { load().then(apply).catch(() => setError("Couldn't load your subscription. Please refresh.")) }, [load, apply])
    const reload = () => load().then(apply).catch(() => undefined)

    const lastDecided = state?.history.find(r => r.status !== "PENDING")
    const rejected = !state?.pending && lastDecided?.status === "REJECTED" ? lastDecided : null

    return (
        <div className="mx-auto w-full max-w-4xl space-y-6 p-4 pb-24 sm:p-6">
            <Link href="/practice" className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline"><ArrowLeft className="h-4 w-4" />Back to practice</Link>
            <div>
                <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900 sm:text-3xl"><Crown className="h-7 w-7 text-amber-500" />Subscription</h1>
                <p className="mt-1 text-sm text-slate-500">{BANK_QUESTIONS} unique questions beyond PYQs, chapter-wise practice and full mock tests. Full previous-year papers stay free for everyone.</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
                <Perk icon={Library} title={`${BANK_QUESTIONS} unique questions`} text="A question bank beyond previous-year papers, by subject and chapter, with solutions." />
                <Perk icon={Layers} title="Chapter-wise practice" text="Build sets from the chapters you're revising, from PYQs or the question bank, in practice or test mode." />
                <Perk icon={Timer} title="Full-length mock tests" text="JEE Main pattern mocks from our institute test series, timed like the exam, with a worked solution for every question." />
            </div>

            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
            {!state ? (
                <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
            ) : (
                <>
                    {state.activeUntil && (
                        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
                            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                            <div>
                                <p className="font-semibold">Your subscription is active until {day(state.activeUntil)}.</p>
                                <p className="text-sm">Chapter-wise practice, the question bank and mock tests are unlocked on your <Link href="/practice" className="font-semibold underline">practice dashboard</Link>. You can renew early: the new period starts when this one ends.</p>
                            </div>
                        </div>
                    )}
                    {state.pending ? (
                        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
                            <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                            <div>
                                <p className="font-semibold">Payment received for confirmation</p>
                                <p className="text-sm">{PLANS[state.pending.plan as PlanKey]?.label ?? state.pending.plan} plan, {rupees(state.pending.amount)}, transaction ID <span className="font-mono">{state.pending.utr}</span>. We&apos;ll check it and switch on your access; this page will show it as soon as it&apos;s confirmed.</p>
                            </div>
                        </div>
                    ) : !state.payment.upiId ? (
                        <p className="rounded-xl border border-dashed bg-white p-6 text-center text-slate-600">Subscriptions open soon. Meanwhile, keep practising previous-year questions for free.</p>
                    ) : (
                        <Checkout state={state} rejected={rejected} onSubmitted={reload} />
                    )}
                    {state.history.length > 0 && <History rows={state.history} />}
                </>
            )}
        </div>
    )
}

function Perk({ icon: Icon, title, text }: { icon: typeof Timer; title: string; text: string }) {
    return (
        <div className="rounded-xl border bg-white p-4 shadow-sm">
            <p className="flex items-center gap-2 font-semibold text-slate-900"><Icon className="h-5 w-5 text-indigo-600" />{title}</p>
            <p className="mt-1 text-sm text-slate-600">{text}</p>
        </div>
    )
}

/** Choose a plan, pay by UPI, then enter the transaction ID. */
function Checkout({ state, rejected, onSubmitted }: { state: State; rejected: Request | null; onSubmitted: () => void }) {
    const [plan, setPlan] = useState<PlanKey>("YEARLY")
    const [utr, setUtr] = useState("")
    const [qr, setQr] = useState("")
    const [copied, setCopied] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState("")
    const upiId = state.payment.upiId!
    const amount = PLANS[plan].amount
    const link = upiPayLink({ upiId, payee: state.payment.payee, amount, note: `IIT NEET Prep ${PLANS[plan].label} plan` })

    useEffect(() => {
        let live = true
        QRCode.toDataURL(link, { width: 240, margin: 1 }).then(url => { if (live) setQr(url) }).catch(() => { if (live) setQr("") })
        return () => { live = false }
    }, [link])

    const copy = async () => {
        try { await navigator.clipboard.writeText(upiId); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* not allowed */ }
    }
    const submit = async () => {
        setBusy(true); setError("")
        const res = await fetch("/api/subscription", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan, utr }) }).catch(() => null)
        setBusy(false)
        if (!res?.ok) return setError((await res?.text()) || "Couldn't send. Check your connection and try again.")
        onSubmitted()
    }

    return (
        <div className="space-y-5">
            {rejected && (
                <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-900">
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                    <p className="text-sm"><b>Your last payment (transaction ID {rejected.utr}) couldn&apos;t be confirmed.</b> {rejected.note}</p>
                </div>
            )}

            <section className="space-y-3">
                <h2 className="text-lg font-semibold text-slate-900">1. Choose a plan</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                    {(Object.keys(PLANS) as PlanKey[]).map(k => {
                        const p = PLANS[k]
                        return (
                            <button key={k} type="button" onClick={() => setPlan(k)} aria-pressed={plan === k}
                                className={cn("relative rounded-2xl border-2 bg-white p-5 text-left shadow-sm transition", plan === k ? "border-indigo-600 ring-4 ring-indigo-100" : "border-slate-200 hover:border-indigo-300")}>
                                {k === "YEARLY" && <span className="absolute -top-2.5 right-4 rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">Save {rupees(YEARLY_SAVING)}</span>}
                                <p className="text-sm font-semibold text-slate-500">{p.label}</p>
                                <p className="mt-1 text-3xl font-extrabold text-slate-900">{rupees(p.amount)}<span className="text-base font-medium text-slate-500"> / {p.per}</span></p>
                                <p className="mt-1 text-xs text-slate-500">{k === "YEARLY" ? `That's about ${rupees(Math.round(p.amount / 12))} a month` : "Renew each month as you need"}</p>
                            </button>
                        )
                    })}
                </div>
            </section>

            <section className="space-y-3">
                <h2 className="text-lg font-semibold text-slate-900">2. Pay {rupees(amount)} by UPI</h2>
                <div className="flex flex-col items-center gap-5 rounded-2xl border bg-white p-5 shadow-sm sm:flex-row sm:items-start">
                    <div className="flex h-[200px] w-[200px] shrink-0 items-center justify-center rounded-xl border bg-white p-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {qr ? <img src={qr} alt={`UPI QR code to pay ${rupees(amount)}`} className="h-full w-full" /> : <Loader2 className="h-6 w-6 animate-spin text-slate-400" />}
                    </div>
                    <div className="w-full space-y-3 text-sm text-slate-700">
                        <p>Scan the QR code with any UPI app (Google Pay, PhonePe, Paytm, BHIM), or pay to this UPI ID:</p>
                        <div className="flex items-center gap-2">
                            <code className="min-w-0 flex-1 truncate rounded-lg bg-slate-100 px-3 py-2 font-mono text-sm text-slate-900">{upiId}</code>
                            <Button variant="outline" size="sm" onClick={copy}><Copy className="h-4 w-4" />{copied ? "Copied" : "Copy"}</Button>
                        </div>
                        <p>Pay to <b>{state.payment.payee}</b>, amount <b>{rupees(amount)}</b>.</p>
                        <a href={link} className="inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 font-semibold text-white hover:bg-indigo-700 sm:hidden">
                            <Smartphone className="h-4 w-4" />Open UPI app to pay
                        </a>
                    </div>
                </div>
            </section>

            <section className="space-y-3">
                <h2 className="text-lg font-semibold text-slate-900">3. Enter your transaction ID</h2>
                <div className="space-y-3 rounded-2xl border bg-white p-5 shadow-sm">
                    <p className="text-sm text-slate-600">After paying, your UPI app shows a <b>UPI transaction ID / UTR</b> (usually 12 digits). Enter it here so we can match your payment.</p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <Input value={utr} onChange={e => setUtr(e.target.value)} inputMode="numeric" placeholder="e.g. 412345678901" aria-label="UPI transaction ID" className="h-11 font-mono sm:max-w-xs" />
                        <Button onClick={submit} disabled={busy || utr.trim().length < 6} className="h-11">
                            {busy && <Loader2 className="h-4 w-4 animate-spin" />}I&apos;ve paid {rupees(amount)}
                        </Button>
                    </div>
                    {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
                    <p className="text-xs text-slate-500">Access starts as soon as we confirm the payment. If you renew while a plan is active, the new period starts when the current one ends.</p>
                </div>
            </section>
        </div>
    )
}

function History({ rows }: { rows: Request[] }) {
    const label = (r: Request) => {
        if (r.status === "PENDING") return "Waiting for confirmation"
        if (r.status === "REJECTED") return "Not confirmed"
        if (r.status === "CANCELLED") return "Ended"
        return r.startsAt && r.endsAt ? `${day(r.startsAt)} – ${day(r.endsAt)}` : "Confirmed"
    }
    return (
        <section className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900">Your payments</h2>
            <ul className="divide-y rounded-xl border bg-white shadow-sm">
                {rows.map(r => (
                    <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                        <span className="font-medium text-slate-900">{PLANS[r.plan as PlanKey]?.label ?? r.plan} · {rupees(r.amount)}</span>
                        <span className="text-slate-500">{label(r)}{r.utr ? <span className="ml-2 font-mono text-xs">{r.utr}</span> : null}</span>
                    </li>
                ))}
            </ul>
        </section>
    )
}
