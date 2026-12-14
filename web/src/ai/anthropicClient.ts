import Anthropic from '@anthropic-ai/sdk'
import { AI_TOOL_SCHEMAS, type ToolSchema, type ToolName } from '../core/aiTools'
import type { CallModel, CallModelParams, ModelStep } from './assistantLoop'

const SYSTEM_PROMPT =
  '你是 PDFlow 的文件編輯助理。只能透過提供的工具讀取頁面資訊與修改操作清單，不能直接存取檔案內容。' +
  '完成使用者的請求後，用一句話總結你做了什麼，不要再呼叫工具。'

export const DEFAULT_ANTHROPIC_MODEL = 'claude-haiku-5-5'

function toAnthropicTools(toolSchemas: ToolSchema[]): Anthropic.Tool[] {
  return toolSchemas.map((schema) => ({
    name: schema.name,
    description: schema.description,
    input_schema: schema.parameters as Anthropic.Tool['input_schema'],
  }))
}

function buildMessages(params: CallModelParams): Anthropic.MessageParam[] {
  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: params.userMessage }]

  params.priorToolCalls.forEach(({ call, result }, index) => {
    const toolUseId = `toolu_${index}`
    messages.push({
      role: 'assistant',
      content: [{ type: 'tool_use', id: toolUseId, name: call.name, input: call.arguments }],
    })
    messages.push({
      role: 'user',
      content: [{ type: 'tool_result', tool_use_id: toolUseId, content: JSON.stringify(result) }],
    })
  })

  return messages
}

export function createAnthropicCallModel(
  apiKey: string,
  model: string = DEFAULT_ANTHROPIC_MODEL,
  toolSchemas: ToolSchema[] = AI_TOOL_SCHEMAS,
): CallModel {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true })

  return async (params: CallModelParams): Promise<ModelStep> => {
    const response = await client.messages.create({
      model,
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      tools: toAnthropicTools(toolSchemas),
      messages: buildMessages(params),
    })

    const toolCalls = response.content
      .filter((block): block is Anthropic.ToolUseBlock => block.type === 'tool_use')
      .map((block) => ({ name: block.name as ToolName, arguments: block.input as Record<string, unknown> }))

    const textBlock = response.content.find((block): block is Anthropic.TextBlock => block.type === 'text')

    return {
      assistantText: textBlock?.text ?? '',
      toolCalls,
      done: toolCalls.length === 0,
    }
  }
}
