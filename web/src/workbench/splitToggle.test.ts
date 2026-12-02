import { describe, expect, it } from 'vitest'
import { toggleSplitBefore } from './splitToggle'

describe('toggleSplitBefore', () => {
  it('adds the page id when it is not already a split point', () => {
    expect(toggleSplitBefore([], 'p2')).toEqual(['p2'])
  })

  it('removes the page id when it is already a split point', () => {
    expect(toggleSplitBefore(['p1', 'p2'], 'p1')).toEqual(['p2'])
  })
})
