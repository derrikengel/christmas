import { describe, it, expect } from 'vitest'
import { evenSplit, allocationsWithinTolerance } from '../../src/lib/giftAllocations.js'

describe('evenSplit', () => {
  it('splits a cost that divides evenly', () => {
    expect(evenSplit(200, 2)).toEqual([100, 100])
  })

  it('splits a cost that does not divide evenly, dropping the remainder', () => {
    expect(evenSplit(10, 3)).toEqual([3.33, 3.33, 3.33])
  })

  it('returns all-nulls when cost is null', () => {
    expect(evenSplit(null, 3)).toEqual([null, null, null])
  })

  it('returns all-nulls when cost is undefined', () => {
    expect(evenSplit(undefined, 2)).toEqual([null, null])
  })

  it('returns the full cost unchanged for a single recipient', () => {
    expect(evenSplit(45.5, 1)).toEqual([45.5])
  })
})

describe('allocationsWithinTolerance', () => {
  it('returns true when allocations sum exactly to cost', () => {
    expect(allocationsWithinTolerance([100, 100], 200)).toBe(true)
  })

  it('returns false when allocations mismatch beyond tolerance', () => {
    expect(allocationsWithinTolerance([100, 40], 150)).toBe(false)
  })

  it('returns true for a rounding-driven near-miss within tolerance', () => {
    expect(allocationsWithinTolerance([3.33, 3.33, 3.33], 10)).toBe(true)
  })

  it('returns true regardless of allocations when cost is null', () => {
    expect(allocationsWithinTolerance([1, 2, 3], null)).toBe(true)
  })

  it('returns true regardless of allocations when cost is undefined', () => {
    expect(allocationsWithinTolerance([1, 2, 3], undefined)).toBe(true)
  })

  it('treats null entries as zero', () => {
    expect(allocationsWithinTolerance([null, 50], 50)).toBe(true)
  })
})
