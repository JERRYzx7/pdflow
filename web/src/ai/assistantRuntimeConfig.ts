import { AI_TOOL_SCHEMAS, type ToolSchema } from '../core/aiTools'

const WEB_TOOL_NAMES = new Set(['get_pages', 'delete_pages', 'set_output'])

export interface AssistantRuntimeConfig {
  toolSchemas: ToolSchema[]
  maxSteps: number
  maxToolCalls: number
}

/**
 * Desktop keeps the full tool set and the existing multi-step auto-chaining loop.
 * The web build is scoped to merge/delete/preview (per TA feedback on v1 scope), so
 * the AI there may only propose one operation at a time, drawn from a matching tool set.
 */
export function resolveAssistantRuntimeConfig(isDesktop: boolean): AssistantRuntimeConfig {
  if (isDesktop) {
    return { toolSchemas: AI_TOOL_SCHEMAS, maxSteps: 8, maxToolCalls: Infinity }
  }
  return {
    toolSchemas: AI_TOOL_SCHEMAS.filter((schema) => WEB_TOOL_NAMES.has(schema.name)),
    maxSteps: 1,
    maxToolCalls: 1,
  }
}
