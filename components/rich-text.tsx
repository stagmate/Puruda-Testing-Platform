import { Fragment } from "react"
import katex from "katex"
import "katex/dist/katex.min.css"
import { parseRichText } from "@/lib/rich-text"

function math(tex: string, display: boolean) {
    return katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: "ignore", output: "html" })
}

/** Renders question text: $LaTeX$ maths, ^{superscript} and _{subscript} markup, and line breaks. */
export function RichText({ text, className }: { text: string | null | undefined; className?: string }) {
    if (!text) return null
    return (
        <span className={className}>
            {parseRichText(text).map((seg, i) => {
                if (seg.kind === "br") return <br key={i} />
                if (seg.kind === "sup") return <sup key={i}>{seg.value}</sup>
                if (seg.kind === "sub") return <sub key={i}>{seg.value}</sub>
                if (seg.kind === "math") {
                    return seg.display
                        ? <span key={i} className="my-1 block overflow-x-auto" dangerouslySetInnerHTML={{ __html: math(seg.value, true) }} />
                        : <span key={i} dangerouslySetInnerHTML={{ __html: math(seg.value, false) }} />
                }
                return <Fragment key={i}>{seg.value}</Fragment>
            })}
        </span>
    )
}
