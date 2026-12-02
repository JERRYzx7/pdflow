import { describe, expect, it } from 'vitest'
import { computeRangeSelection } from './selection'

describe('computeRangeSelection', () => {
  const ordered = ['a', 'b', 'c', 'd', 'e']

  it('selects the range from anchor to target, in document order, when target is after anchor', () => {
    expect(computeRangeSelection(ordered, 'b', 'd')).toEqual(['b', 'c', 'd'])
  })

  it('selects the range from anchor to target, in document order, when target is before anchor', () => {
    expect(computeRangeSelection(ordered, 'd', 'b')).toEqual(['b', 'c', 'd'])
  })

  it('returns a single id when anchor and target are the same', () => {
    expect(computeRangeSelection(ordered, 'c', 'c')).toEqual(['c'])
  })

  it('returns an empty array when either id is not in the list', () => {
    expect(computeRangeSelection(ordered, 'z', 'b')).toEqual([])
    expect(computeRangeSelection(ordered, 'b', 'z')).toEqual([])
  })
})
