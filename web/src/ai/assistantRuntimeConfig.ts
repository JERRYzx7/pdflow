import { AI_TOOL_SCHEMAS, type ToolSchema } from '../core/aiTools'

export interface AssistantRuntimeConfig {
  toolSchemas: ToolSchema[]
  maxSteps: number
  maxToolCalls: number
}

/**
 * Both builds get the full tool set. Desktop keeps the existing unbounded multi-step
 * loop; the web build gets a bounded multi-step budget (still enough for a combo like
 * "delete a page, rotate the rest, switch to split output" in one turn) rather than
 * desktop's unlimited loop, as a cost/runaway-loop guard for the hosted build.
 */
export function resolveAssistantRuntimeConfig(isDesktop: boolean): AssistantRuntimeConfig {
  if (isDesktop) {
    return { toolSchemas: AI_TOOL_SCHEMAS, maxSteps: 8, maxToolCalls: Infinity }
  }
  return { toolSchemas: AI_TOOL_SCHEMAS, maxSteps: 6, maxToolCalls: 6 }
}
