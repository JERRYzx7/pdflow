import { describe, expect, it } from 'vitest'
import { AI_TOOL_SCHEMAS } from '../core/aiTools'
import { resolveAssistantRuntimeConfig } from './assistantRuntimeConfig'

describe('resolveAssistantRuntimeConfig', () => {
  it('gives the desktop build the full tool set and the existing multi-step loop', () => {
    const config = resolveAssistantRuntimeConfig(true)

    expect(config.toolSchemas).toEqual(AI_TOOL_SCHEMAS)
    expect(config.maxSteps).toBe(8)
    expect(config.maxToolCalls).toBe(Infinity)
  })

  it('gives the web build the full tool set and a bounded multi-step loop', () => {
    const config = resolveAssistantRuntimeConfig(false)

    expect(config.toolSchemas).toEqual(AI_TOOL_SCHEMAS)
    expect(config.maxSteps).toBe(6)
    expect(config.maxToolCalls).toBe(6)
  })
})
