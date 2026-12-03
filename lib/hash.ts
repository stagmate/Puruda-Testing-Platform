import { getRounds, hash, compare } from "bcryptjs"

// bcrypt work factor. 10 is bcrypt's standard default and takes ~0.1 s per check;
// 12 (used before) took ~0.4 s or more on serverless CPUs and made sign-in slow.
export const PASSWORD_COST = 10

export async function hashPassword(password: string) {
    return await hash(password, PASSWORD_COST)
}

export async function verifyPassword(password: string, hashed: string) {
    return await compare(password, hashed)
}

/** True for a hash made with a different cost, which is re-hashed at the next sign-in. */
export function needsRehash(hashed: string): boolean {
    try { return getRounds(hashed) !== PASSWORD_COST } catch { return false }
}
