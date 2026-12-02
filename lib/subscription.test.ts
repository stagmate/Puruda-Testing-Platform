import { describe, expect, it } from "vitest"
import { PLANS, YEARLY_SAVING, accessUntil, addMonths, cleanUtr, isActive, isUpiId, nextPeriod, upiPayLink } from "./subscription"

describe("subscriptions", () => {
    const now = new Date("2026-12-02T10:00:00Z")

    it("has the two plans", () => {
        expect(PLANS.MONTHLY.amount).toBe(49)
        expect(PLANS.YEARLY.amount).toBe(500)
        expect(YEARLY_SAVING).toBe(88)
    })

    it("adds calendar months, clamping to the month's last day", () => {
        expect(addMonths(new Date(2026, 0, 31), 1)).toEqual(new Date(2026, 1, 28))
        expect(addMonths(new Date(2026, 11, 2, 15), 1)).toEqual(new Date(2027, 0, 2, 15))
        expect(addMonths(new Date(2026, 11, 2), 12)).toEqual(new Date(2027, 11, 2))
    })

    it("starts a renewal when the current access ends, else now", () => {
        const end = new Date("2026-12-20T00:00:00Z")
        expect(nextPeriod("MONTHLY", end, now).startsAt).toEqual(end)
        expect(nextPeriod("MONTHLY", new Date("2026-11-01T00:00:00Z"), now).startsAt).toEqual(now)
        expect(nextPeriod("YEARLY", null, now).endsAt).toEqual(addMonths(now, 12))
    })

    it("knows when access is on", () => {
        const s = { status: "ACTIVE", startsAt: "2026-12-01T00:00:00Z", endsAt: "2027-01-01T00:00:00Z" }
        expect(isActive(s, now)).toBe(true)
        expect(isActive({ ...s, status: "PENDING" }, now)).toBe(false)
        expect(isActive({ ...s, startsAt: "2026-12-05T00:00:00Z" }, now)).toBe(false)
        expect(accessUntil([s, { ...s, endsAt: "2027-02-01T00:00:00Z" }, { ...s, status: "REJECTED", endsAt: "2028-01-01T00:00:00Z" }], now))
            .toEqual(new Date("2027-02-01T00:00:00Z"))
        expect(accessUntil([{ ...s, endsAt: "2026-11-30T00:00:00Z" }], now)).toBeNull()
    })

    it("checks UTRs and UPI IDs, and builds a pay link", () => {
        expect(cleanUtr(" 4123 5678 9012 ")).toBe("412356789012")
        expect(cleanUtr("abc")).toBeNull()
        expect(isUpiId("iitneetprep@okicici")).toBe(true)
        expect(isUpiId("not an id")).toBe(false)
        const link = upiPayLink({ upiId: "a.b@ybl", payee: "IIT NEET Prep", amount: 49, note: "Monthly plan" })
        expect(link).toBe("upi://pay?pa=a.b%40ybl&pn=IIT%20NEET%20Prep&am=49.00&cu=INR&tn=Monthly%20plan")
    })
})
