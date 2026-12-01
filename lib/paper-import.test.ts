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
            expect(q.text.length, `Q${q.number} text`).toBeGreaterThan(10)
            for (const f of [q.image, q.solutionImage, ...q.optionImages]) if (f) expect(fs.existsSync(path.join(dir, f)), f).toBe(true)
            if (q.type !== "INTEGER") expect(q.options).toHaveLength(4)
        }
        expect(manifest!.questions.filter(q => q.image).map(q => q.number)).toEqual([27, 29, 39, 47, 50, 53, 61, 63, 73])
        expect(manifest!.questions.filter(q => q.optionImages.length).map(q => q.number)).toEqual([42, 61, 63, 67])
        // Solutions are typed; diagrams only where the working needs one.
        for (const q of manifest!.questions) expect(q.solution.length, `Q${q.number} solution`).toBeGreaterThan(20)
        expect(manifest!.questions.filter(q => q.solutionImage).map(q => q.number)).toEqual([3, 4, 6, 11, 27, 38, 61, 65, 67])
    })

    it("rejects a bad answer key", () => {
        const { problems } = readManifest({
            format: "puruda-paper", version: 1, examTag: "x", test: { title: "t", duration: 60 },
            questions: [{ number: 1, subject: "Physics", type: "SINGLE", text: "Pick one", correct: "E", options: ["a", "b"] }],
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
