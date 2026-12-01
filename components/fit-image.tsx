"use client"

import { useState } from "react"
import { ZoomIn } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * A question image that uses the full width it is given and shrinks to fit
 * the height left on screen (so the question never needs scrolling). Tap to
 * open it full screen.
 */
export function FitImage({ src, alt, onZoom, className }: { src: string; alt: string; onZoom: () => void; className?: string }) {
    const [ratio, setRatio] = useState<number | null>(null)
    return (
        <button
            type="button"
            onClick={onZoom}
            aria-label={`Open ${alt} full screen`}
            className={cn("group relative min-h-[96px] w-full shrink cursor-zoom-in overflow-hidden rounded-lg border bg-white", className)}
            // Natural shape until the space runs out; then flexbox shrinks it and the image scales down inside.
            style={{ aspectRatio: ratio ? String(ratio) : "4 / 1" }}
        >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
                src={src}
                alt={alt}
                onLoad={e => { const i = e.currentTarget; if (i.naturalWidth && i.naturalHeight) setRatio(i.naturalWidth / i.naturalHeight) }}
                className="absolute inset-0 h-full w-full object-contain object-left-top p-1"
            />
            <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-md bg-black/65 px-2 py-1 text-xs font-medium text-white"><ZoomIn className="h-4 w-4" />Enlarge</span>
        </button>
    )
}
