"use client"

import { useState } from "react"
import { usePathname } from "next/navigation"
import { isDashboardPath } from "@/lib/dashboard-routes"
import Link from "next/link"
import { BrandLogo } from "@/components/brand"
import { Menu, X, ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DemoRequestDialog } from "./landing/demo-request-dialog"

const NAV = [
    { href: "/pyq", label: "Free JEE PYQs", accent: true },
    { href: "/#students", label: "Mock tests" },
    { href: "/#solutions", label: "For institutes" },
    { href: "/#features", label: "Features" },
    { href: "/#pricing", label: "Pricing" },
    { href: "/#faq", label: "FAQ" },
]

export function GlobalHeader() {
    const pathname = usePathname()
    const [mobileOpen, setMobileOpen] = useState(false)

    if (isDashboardPath(pathname)) return null

    return (
        <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-[100] h-16 sm:h-20 transition-all">
            <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between">
                {/* Brand Logo */}
                <Link href="/" className="flex items-center hover:opacity-90 transition-opacity" aria-label="IIT NEET Prep home">
                    <BrandLogo className="h-9 sm:h-11" priority />
                </Link>

                {/* Desktop Nav Items */}
                <nav className="hidden lg:flex items-center gap-5 xl:gap-7 text-sm font-semibold text-slate-600">
                    {NAV.map(n => (
                        <Link key={n.href} href={n.href} className={n.accent ? "font-bold text-orange-600 hover:text-orange-700" : "hover:text-indigo-600 transition-colors"}>
                            {n.label}
                        </Link>
                    ))}
                </nav>

                {/* Action CTAs */}
                <div className="hidden sm:flex items-center gap-3">
                    <Link href="/login">
                        <Button variant="outline" size="sm" className="h-10 px-4 rounded-xl text-xs font-bold border-slate-200 text-slate-700 hover:bg-slate-50">
                            Log in
                        </Button>
                    </Link>
                    <Link href="/pyq/signup">
                        <Button size="sm" className="h-10 px-5 rounded-xl text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white shadow-md shadow-orange-100 flex items-center gap-1.5">
                            Start free <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                    </Link>
                </div>

                {/* Mobile menu trigger */}
                <button
                    onClick={() => setMobileOpen(!mobileOpen)}
                    className="lg:hidden p-2 rounded-xl text-slate-700 hover:bg-slate-100 transition-colors"
                    aria-label="Toggle Navigation"
                >
                    {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
                </button>
            </div>

            {/* Mobile dropdown */}
            {mobileOpen && (
                <div className="lg:hidden bg-white border-b border-slate-200 px-6 py-5 space-y-4 shadow-xl animate-in slide-in-from-top-2">
                    <div className="flex flex-col space-y-3 font-semibold text-sm text-slate-700">
                        {NAV.map(n => (
                            <Link key={n.href} href={n.href} onClick={() => setMobileOpen(false)} className={n.accent ? "py-1 font-bold text-orange-600" : "py-1 hover:text-indigo-600"}>
                                {n.label}
                            </Link>
                        ))}
                    </div>
                    <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
                        <Link href="/pyq/signup" onClick={() => setMobileOpen(false)}>
                            <Button className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold h-11 rounded-xl">Practise PYQs free</Button>
                        </Link>
                        <Link href="/login" onClick={() => setMobileOpen(false)}>
                            <Button variant="outline" className="w-full font-semibold h-11 rounded-xl">Student login</Button>
                        </Link>
                        <DemoRequestDialog defaultTier="Institute Pro">
                            <Button variant="outline" className="w-full font-semibold h-11 rounded-xl">Request a demo for your institute</Button>
                        </DemoRequestDialog>
                    </div>
                </div>
            )}
        </header>
    )
}
