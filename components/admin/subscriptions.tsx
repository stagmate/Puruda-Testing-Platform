"use client"

import { useCallback, useEffect, useState } from "react"
import { BadgeIndianRupee, Check, Info, Plus, Settings2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
    Badge, DataTable, EmptyState, Field, FormDialog, LoadingRow, Panel, PanelHeader, SearchInput, getJson, plural, readError, send,
} from "@/components/admin/kit"
import { PLANS, isActive, rupees, type PlanKey } from "@/lib/subscription"
import { formatPhone } from "@/lib/phone"
import { cn } from "@/lib/utils"

type Row = {
    id: string; plan: string; amount: number; status: string; utr: string | null; note: string | null
    startsAt: string | null; endsAt: string | null; createdAt: string; decidedAt: string | null
    user: { id: string; name: string | null; phone: string | null }
}
type Tab = "PENDING" | "ACTIVE" | "ALL"

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—")
const time = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
const planLabel = (p: string) => (p in PLANS ? `${PLANS[p as PlanKey].label} · ${rupees(PLANS[p as PlanKey].amount)}` : p)

/** Individual student subscriptions: confirm UPI payments, see who has access, set where payments go. */
export function Subscriptions() {
    const [rows, setRows] = useState<Row[]>([])
    const [payment, setPayment] = useState<{ upiId: string; payee: string } | null>(null)
    const [loading, setLoading] = useState(true)
    const [tab, setTab] = useState<Tab>("PENDING")
    const [search, setSearch] = useState("")
    const [error, setError] = useState("")
    const [busy, setBusy] = useState<string | null>(null)
    const [rejecting, setRejecting] = useState<Row | null>(null)
    const [granting, setGranting] = useState(false)
    const [editingPayment, setEditingPayment] = useState(false)

    const fetchAll = useCallback(() => Promise.all([
        getJson<Row[]>("/api/admin/subscriptions", []),
        getJson<{ upiId: string; payee: string } | null>("/api/admin/settings/payment", null),
    ]), [])
    const apply = useCallback(([r, p]: [Row[], { upiId: string; payee: string } | null]) => { setRows(r); setPayment(p); setLoading(false) }, [])
    const reload = useCallback(() => fetchAll().then(apply), [fetchAll, apply])
    useEffect(() => { fetchAll().then(apply) }, [fetchAll, apply])

    const act = async (r: Row, action: "approve" | "reject" | "cancel", note?: string) => {
        setError(""); setBusy(r.id)
        const res = await send(`/api/admin/subscriptions/${r.id}`, "PATCH", { action, note })
        setBusy(null)
        if (!res?.ok) { setError(await readError(res)); return false }
        await reload()
        return true
    }

    const now = new Date()
    const pending = rows.filter(r => r.status === "PENDING")
    const active = rows.filter(r => r.status === "ACTIVE" && r.endsAt && new Date(r.endsAt) > now)
    const subscribers = new Set(rows.filter(r => isActive(r, now)).map(r => r.user.id)).size
    const revenue = rows.filter(r => r.status === "ACTIVE" || r.status === "CANCELLED").reduce((n, r) => n + r.amount, 0)
    const q = search.trim().toLowerCase()
    const shown = (tab === "PENDING" ? pending : tab === "ACTIVE" ? active : rows)
        .filter(r => !q || `${r.user.name ?? ""} ${r.user.phone ?? ""} ${r.utr ?? ""}`.toLowerCase().includes(q))

    return (
        <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-orange-100 bg-orange-50/70 p-4 text-sm text-orange-950">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
                <div className="space-y-1">
                    <p><b>How it works:</b> students who sign up with their phone pay {rupees(PLANS.MONTHLY.amount)}/month or {rupees(PLANS.YEARLY.amount)}/year by UPI to the ID below, then enter the UPI transaction ID (UTR). Check the payment in your bank or UPI app and approve it here: access starts at once and runs for the plan&apos;s length.</p>
                    <p>Subscribers get chapter-wise practice (PYQs and the question bank), question-bank practice and the tests marked <b>Available to subscribers</b> (Tests → Settings or Release). Full PYQ papers stay free for everyone.</p>
                </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Stat label="Waiting for approval" value={String(pending.length)} tone={pending.length ? "text-orange-600" : "text-slate-900"} />
                <Stat label="Active subscribers" value={String(subscribers)} />
                <Stat label="Approved payments (total)" value={rupees(revenue)} />
                <div className="rounded-xl border bg-white p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-500">Payments go to</p>
                            {payment?.upiId
                                ? <><p className="truncate font-semibold text-slate-900">{payment.upiId}</p><p className="truncate text-xs text-slate-500">{payment.payee}</p></>
                                : <p className="font-semibold text-red-700">Not set: students can&apos;t pay yet</p>}
                        </div>
                        <Button variant="outline" size="sm" onClick={() => setEditingPayment(true)}><Settings2 className="h-4 w-4" />{payment?.upiId ? "Change" : "Set up"}</Button>
                    </div>
                </div>
            </div>

            <Panel>
                <PanelHeader
                    title="Subscriptions"
                    subtitle={`${plural(pending.length, "payment")} waiting · ${plural(active.length, "active or upcoming plan")}`}
                    actions={<>
                        <SearchInput value={search} onChange={setSearch} placeholder="Name, phone or UTR" className="w-full sm:w-60" />
                        <Button onClick={() => setGranting(true)}><Plus className="h-4 w-4" />Add plan</Button>
                    </>}
                />
                <div className="flex gap-1 border-b px-4 pt-3 md:px-5" role="tablist">
                    {([["PENDING", `Waiting (${pending.length})`], ["ACTIVE", `Active (${active.length})`], ["ALL", `All (${rows.length})`]] as const).map(([k, label]) => (
                        <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                            className={cn("-mb-px border-b-2 px-3 pb-2 text-sm font-medium", tab === k ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-800")}>
                            {label}
                        </button>
                    ))}
                </div>
                {error && <p className="mx-4 mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 md:mx-5" role="alert">{error}</p>}
                {loading ? <LoadingRow /> : (
                    <DataTable
                        rows={shown}
                        rowKey={r => r.id}
                        empty={<EmptyState icon={BadgeIndianRupee} title={tab === "PENDING" ? "No payments waiting" : "No subscriptions yet"} hint={tab === "PENDING" ? "New UPI payments from students show up here for you to confirm." : undefined} />}
                        columns={[
                            { header: "Student", cell: r => <div><p className="font-semibold text-slate-900">{r.user.name || "—"}</p><p className="text-xs text-slate-500">{r.user.phone ? formatPhone(r.user.phone) : "no phone"}</p></div> },
                            { header: "Plan", cell: r => <span className="whitespace-nowrap">{planLabel(r.plan)}</span> },
                            { header: "Payment", cell: r => <div><p className="font-mono text-xs text-slate-800">{r.utr ?? "—"}</p><p className="text-xs text-slate-500">{time(r.createdAt)}</p></div> },
                            { header: "Access", cell: r => <div><StatusBadge r={r} /><p className="mt-0.5 text-xs text-slate-500">{r.startsAt ? `${day(r.startsAt)} → ${day(r.endsAt)}` : r.note ?? ""}</p></div> },
                            {
                                header: "Actions", className: "w-56 text-right", cell: r => (
                                    <div className="flex justify-end gap-2">
                                        {r.status === "PENDING" && <>
                                            <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" disabled={busy === r.id} onClick={() => act(r, "approve")}><Check className="h-4 w-4" />Approve</Button>
                                            <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => setRejecting(r)}><X className="h-4 w-4" />Reject</Button>
                                        </>}
                                        {r.status === "ACTIVE" && r.endsAt && new Date(r.endsAt) > now && (
                                            <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => { if (confirm(`End ${r.user.name || "this student"}'s plan now?`)) act(r, "cancel") }}>End plan</Button>
                                        )}
                                    </div>
                                ),
                            },
                        ]}
                    />
                )}
            </Panel>

            {rejecting && <RejectDialog row={rejecting} onClose={() => setRejecting(null)} onReject={note => act(rejecting, "reject", note)} />}
            {granting && <GrantDialog onClose={() => setGranting(false)} onSaved={reload} />}
            {editingPayment && <PaymentDialog current={payment} onClose={() => setEditingPayment(false)} onSaved={reload} />}
        </div>
    )
}

function Stat({ label, value, tone = "text-slate-900" }: { label: string; value: string; tone?: string }) {
    return (
        <div className="rounded-xl border bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500">{label}</p>
            <p className={cn("mt-1 text-2xl font-bold", tone)}>{value}</p>
        </div>
    )
}

function StatusBadge({ r }: { r: Row }) {
    const now = new Date()
    if (r.status === "PENDING") return <Badge tone="orange">Waiting</Badge>
    if (r.status === "REJECTED") return <Badge tone="red">Rejected</Badge>
    if (r.status === "CANCELLED") return <Badge>Ended early</Badge>
    if (r.startsAt && new Date(r.startsAt) > now) return <Badge tone="blue">Starts {day(r.startsAt)}</Badge>
    if (isActive(r, now)) return <Badge tone="green">Active</Badge>
    return <Badge>Expired</Badge>
}

function RejectDialog({ row, onClose, onReject }: { row: Row; onClose: () => void; onReject: (note: string) => Promise<boolean> }) {
    const [note, setNote] = useState("Payment not found. Check the transaction ID and try again.")
    const [busy, setBusy] = useState(false)
    return (
        <FormDialog open title="Reject this payment?" description={`${row.user.name || "The student"} will see this message and can submit the payment again.`}
            onClose={onClose} busy={busy} submitLabel="Reject payment"
            onSubmit={async () => { setBusy(true); const ok = await onReject(note); setBusy(false); if (ok) onClose() }}>
            <Field label="Message to the student" htmlFor="reject-note">
                <Input id="reject-note" value={note} onChange={e => setNote(e.target.value)} maxLength={200} />
            </Field>
        </FormDialog>
    )
}

function GrantDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<unknown> }) {
    const [phone, setPhone] = useState("")
    const [plan, setPlan] = useState<PlanKey>("MONTHLY")
    const [note, setNote] = useState("")
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState("")
    const save = async () => {
        setBusy(true); setError("")
        const res = await send("/api/admin/subscriptions", "POST", { phone, plan, note })
        setBusy(false)
        if (!res?.ok) return setError(await readError(res))
        await onSaved(); onClose()
    }
    return (
        <FormDialog open title="Add a plan" description="For a student who paid another way (e.g. cash). Access starts now, or when their current plan ends."
            onClose={onClose} onSubmit={save} busy={busy} error={error} submitLabel="Add plan">
            <Field label="Student's mobile number" hint="The number they signed up with" htmlFor="grant-phone">
                <Input id="grant-phone" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="98765 43210" autoFocus />
            </Field>
            <Field label="Plan">
                <Select value={plan} onValueChange={v => setPlan(v as PlanKey)}>
                    <SelectTrigger className="w-full" aria-label="Plan"><SelectValue /></SelectTrigger>
                    <SelectContent>{(Object.keys(PLANS) as PlanKey[]).map(k => <SelectItem key={k} value={k}>{planLabel(k)}</SelectItem>)}</SelectContent>
                </Select>
            </Field>
            <Field label="Note (optional)" htmlFor="grant-note">
                <Input id="grant-note" value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. Paid in cash at the centre" maxLength={200} />
            </Field>
        </FormDialog>
    )
}

function PaymentDialog({ current, onClose, onSaved }: { current: { upiId: string; payee: string } | null; onClose: () => void; onSaved: () => Promise<unknown> }) {
    const [upiId, setUpiId] = useState(current?.upiId ?? "")
    const [payee, setPayee] = useState(current?.payee || "IIT NEET Prep")
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState("")
    const save = async () => {
        setBusy(true); setError("")
        const res = await send("/api/admin/settings/payment", "PUT", { upiId, payee })
        setBusy(false)
        if (!res?.ok) return setError(await readError(res))
        await onSaved(); onClose()
    }
    return (
        <FormDialog open title="Where students pay" description="Students see this UPI ID and a QR code for it, with the plan's amount filled in."
            onClose={onClose} onSubmit={save} busy={busy} error={error} submitLabel="Save">
            <Field label="UPI ID" hint="e.g. yourbusiness@okicici" htmlFor="upi-id">
                <Input id="upi-id" value={upiId} onChange={e => setUpiId(e.target.value)} placeholder="name@bank" autoFocus />
            </Field>
            <Field label="Name shown to students" htmlFor="upi-payee">
                <Input id="upi-payee" value={payee} onChange={e => setPayee(e.target.value)} maxLength={60} />
            </Field>
        </FormDialog>
    )
}
