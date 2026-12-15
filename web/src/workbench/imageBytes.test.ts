import { describe, expect, it } from 'vitest'
import { dataUrlToBytes } from './imageBytes'

describe('dataUrlToBytes', () => {
  it('decodes the base64 payload of a data URL into bytes', () => {
    // "AB" base64-encodes to "QUI="
    const result = dataUrlToBytes('data:text/plain;base64,QUI=')
    expect(Array.from(result)).toEqual([65, 66])
  })
})
