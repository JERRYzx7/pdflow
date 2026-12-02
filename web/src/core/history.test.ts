import { describe, expect, it } from 'vitest'
import { createHistory, pushState, redo, undo } from './history'

describe('history', () => {
  it('starts with the initial state as present and empty past/future', () => {
    const history = createHistory(0)

    expect(history.present).toBe(0)
    expect(history.past).toEqual([])
    expect(history.future).toEqual([])
  })

  it('pushState moves the old present into past and clears future', () => {
    let history = createHistory(0)
    history = pushState(history, 1)
    history = pushState(history, 2)
    history = undo(history) // present=1, future=[2]

    history = pushState(history, 99)

    expect(history.present).toBe(99)
    expect(history.past).toEqual([0, 1])
    expect(history.future).toEqual([])
  })

  it('undo restores the previous present and pushes current into future', () => {
    let history = createHistory(0)
    history = pushState(history, 1)

    history = undo(history)

    expect(history.present).toBe(0)
    expect(history.past).toEqual([])
    expect(history.future).toEqual([1])
  })

  it('undo on empty past is a no-op', () => {
    const history = createHistory(0)

    const result = undo(history)

    expect(result).toEqual(history)
  })

  it('redo restores the next future state', () => {
    let history = createHistory(0)
    history = pushState(history, 1)
    history = undo(history)

    history = redo(history)

    expect(history.present).toBe(1)
    expect(history.past).toEqual([0])
    expect(history.future).toEqual([])
  })

  it('redo on empty future is a no-op', () => {
    const history = createHistory(0)

    const result = redo(history)

    expect(result).toEqual(history)
  })
})
