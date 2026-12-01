// Display helpers for questions whose content is a printed image.

/** True when an option's text is only its own label, e.g. "(A)" or "A" (the content is in the image). */
export function isLabelOnlyOption(text: string, index: number): boolean {
    const letter = String.fromCharCode(65 + index)
    return new RegExp(`^\\(?${letter}\\)?\\.?$`, "i").test(text.trim())
}

/** A question shown as one printed image (no typed text). */
export function isImageOnly(q: { text?: string | null; imageUrl?: string | null }): boolean {
    return !!q.imageUrl && !(q.text ?? "").trim()
}
