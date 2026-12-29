import { describe, expect, it } from 'vitest'
import { addDays, countDays, daySchema, eachDay } from './days'

describe('days', () => {
  it('adds days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
  })

  it('counts days inclusively, 0 for a reversed range', () => {
    expect(countDays('2026-12-01', '2026-12-31')).toBe(31)
    expect(countDays('2026-12-29', '2026-12-29')).toBe(1)
    expect(countDays('2026-12-30', '2026-12-29')).toBe(0)
  })

  it('lists each day of a range', () => {
    expect(eachDay('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
    expect(eachDay('2026-12-30', '2026-12-29')).toEqual([])
  })

  it('stops at the end of year 9999 instead of looping forever', () => {
    expect(eachDay('9999-12-30', '9999-12-31')).toEqual(['9999-12-30', '9999-12-31'])
  })

  it('accepts only real calendar dates', () => {
    expect(daySchema.safeParse('2028-02-29').success).toBe(true)
    for (const day of ['2026-02-29', '2026-02-30', '2026-13-01', '2026-1-01', '26-01-01']) {
      expect(daySchema.safeParse(day).success, day).toBe(false)
    }
  })
})
