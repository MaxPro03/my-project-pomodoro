import { z } from 'zod'

// days are plain local YYYY-MM-DD strings computed on the client, so no timezone math here

// a real calendar date (no 2026-02-30), checked by zod
export const daySchema = z.iso.date()

const DAY_MS = 86400000
const toDate = (day: string) => new Date(`${day}T00:00:00Z`)
const toDay = (date: Date) => date.toISOString().slice(0, 10)

export const addDays = (day: string, n: number) => toDay(new Date(toDate(day).getTime() + n * DAY_MS))

// number of days from `from` to `to` inclusive, 0 when `to` is before `from`
export const countDays = (from: string, to: string) =>
  Math.max(0, Math.round((toDate(to).getTime() - toDate(from).getTime()) / DAY_MS) + 1)

// built from the count, not by comparing strings: past year 9999 toISOString gives "+010000-..",
// which sorts before "9999-..", and a `day <= to` loop never ends
export const eachDay = (from: string, to: string) =>
  Array.from({ length: countDays(from, to) }, (_, i) => addDays(from, i))
