import { describe, expect, it } from "vitest"
import fs from "fs"
import path from "path"
import { matchBatches, readManifest, sameSubject } from "./paper-import"

const dir = path.join(__dirname, "../prisma/seed-data/pts-jee-full-mock-1")

describe("paper import", () => {
    it("reads the JEE MOCK 1 manifest: 75 valid questions with their images on disk", () => {
        const { manifest, problems } = readManifest(JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8")))
        expect(problems).toEqual([])
        expect(manifest!.questions).toHaveLength(75)
        expect(manifest!.test.title).toBe("JEE MOCK 1")
        const bySubject = (s: string) => manifest!.questions.filter(q => q.subject === s).length
        expect([bySubject("Mathematics"), bySubject("Physics"), bySubject("Chemistry")]).toEqual([25, 25, 25])
        expect(manifest!.questions.filter(q => q.type === "INTEGER").map(q => q.number)).toEqual([21, 22, 23, 24, 25, 46, 47, 48, 49, 50, 71, 72, 73, 74, 75])
        for (const q of manifest!.questions) {
            expect(fs.existsSync(path.join(dir, q.image))).toBe(true)
            if (q.solutionImage) expect(fs.existsSync(path.join(dir, q.solutionImage))).toBe(true)
        }
    })

    it("rejects a bad answer key", () => {
        const { problems } = readManifest({
            format: "puruda-paper", version: 1, examTag: "x", test: { title: "t", duration: 60 },
            questions: [{ number: 1, subject: "Physics", type: "SINGLE", correct: "E", options: ["(A)", "(B)"], image: "q1.webp" }],
        })
        expect(problems[0]).toMatch(/Question 1/)
    })

    it("finds every JEE Mains batch, any timing, but not Advanced", () => {
        const batches = [
            { name: "Morning", course: { name: "JEE Mains 2027" } },
            { name: "JEE Main Evening", course: { name: "Engineering" } },
            { name: "Morning", course: { name: "JEE Advanced 2027" } },
            { name: "NEET Morning", course: { name: "NEET 2027" } },
        ]
        const got = matchBatches(batches, /\bmains?\b/i, /adv/i)
        expect(got.map(b => `${b.course.name}/${b.name}`)).toEqual(["JEE Mains 2027/Morning", "Engineering/JEE Main Evening"])
        expect(sameSubject("Maths", "Mathematics")).toBe(true)
    })
})

import { isImageOnly, isLabelOnlyOption } from "./question-display"

describe("printed questions", () => {
    it("treats '(A)'-style options as labels and text-less image questions as printed", () => {
        expect(isLabelOnlyOption("(A)", 0)).toBe(true)
        expect(isLabelOnlyOption("B", 1)).toBe(true)
        expect(isLabelOnlyOption("(B)", 0)).toBe(false)
        expect(isLabelOnlyOption("119x + 102y = 125", 0)).toBe(false)
        expect(isImageOnly({ text: "", imageUrl: "/api/assets/x" })).toBe(true)
        expect(isImageOnly({ text: "Find x", imageUrl: "/api/assets/x" })).toBe(false)
    })
})
