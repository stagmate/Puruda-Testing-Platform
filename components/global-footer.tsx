"use client"

import { usePathname } from "next/navigation"
import { isDashboardPath } from "@/lib/dashboard-routes"
import Link from "next/link"
import { BrandMark } from "@/components/brand"

export function GlobalFooter() {
    const pathname = usePathname()
    if (isDashboardPath(pathname)) return null

    return (
        <footer className="bg-slate-950 text-slate-400 border-t border-slate-800 text-sm">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
                    {/* Brand & Description */}
                    <div className="lg:col-span-2 space-y-4">
                        <BrandMark tone="dark" iconClassName="h-9 w-9" />
                        <p className="text-slate-400 text-xs sm:text-sm leading-relaxed max-w-sm">
                            Free JEE Main previous-year questions as mock tests for every aspirant, and a complete online test platform for coaching institutes and schools.
                        </p>
                    </div>

                    <FooterColumn title="Practise free" links={[
                        { href: "/pyq", label: "JEE Main PYQ library" },
                        { href: "/pyq/signup", label: "Sign up with your phone" },
                        { href: "/pyq/login", label: "Log in (PYQ account)" },
                        { href: "/#plans", label: "Student plans: ₹49/month" },
                    ]} />
                    <FooterColumn title="Students" links={[
                        { href: "/login", label: "Student login" },
                        { href: "/#students", label: "Mock tests & results" },
                        { href: "/#simulator", label: "Try the test screen" },
                        { href: "/#faq", label: "FAQ" },
                    ]} />
                    <FooterColumn title="Institutes" links={[
                        { href: "/#solutions", label: "Coaching, schools & colleges" },
                        { href: "/#features", label: "Features" },
                        { href: "/#pricing", label: "Plans & pricing" },
                        { href: "/login", label: "Admin / faculty login" },
                    ]} />
                </div>

                {/* Partner */}
                <div className="pt-10 mt-12 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">In collaboration with</span>
                    <a
                        href="https://purudaclasses.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-xl bg-white px-4 py-2.5 shadow-sm ring-1 ring-white/10 transition hover:ring-2 hover:ring-teal-400"
                        aria-label="Puruda Classes (opens purudaclasses.com)"
                    >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/brand/puruda-classes.webp" alt="Puruda Classes" width={683} height={364} className="h-16 w-auto sm:h-20" />
                    </a>
                </div>

                <div className="pt-8 mt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
                    <div>
                        © {new Date().getFullYear()} IIT NEET Prep. All rights reserved.
                    </div>
                    <a href="https://purudaclasses.com/" target="_blank" rel="noopener noreferrer" className="hover:text-slate-300">purudaclasses.com</a>
                </div>
            </div>
        </footer>
    )
}

function FooterColumn({ title, links }: { title: string; links: { href: string; label: string; external?: boolean }[] }) {
    return (
        <div className="space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">{title}</h4>
            <ul className="space-y-2 text-xs">
                {links.map(l => (
                    <li key={l.href}>
                        {l.external
                            ? <a href={l.href} target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">{l.label}</a>
                            : <Link href={l.href} className="hover:text-white transition-colors">{l.label}</Link>}
                    </li>
                ))}
            </ul>
        </div>
    )
}
