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

  it('restricts the web build to one confirmable operation drawn from a narrowed tool set', () => {
    const config = resolveAssistantRuntimeConfig(false)

    expect(config.toolSchemas.map((s) => s.name).sort()).toEqual(['delete_pages', 'get_pages', 'set_output'])
    expect(config.maxSteps).toBe(1)
    expect(config.maxToolCalls).toBe(1)
  })
})
