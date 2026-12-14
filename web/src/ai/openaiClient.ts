import OpenAI from 'openai'
import { AI_TOOL_SCHEMAS, type ToolSchema, type ToolName } from '../core/aiTools'
import type { CallModel, CallModelParams, ModelStep } from './assistantLoop'

const SYSTEM_PROMPT =
  '你是 PDFlow 的文件編輯助理。只能透過提供的工具讀取頁面資訊與修改操作清單，不能直接存取檔案內容。' +
  '完成使用者的請求後，用一句話總結你做了什麼，不要再呼叫工具。'

export const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini'

function toOpenAiTools(toolSchemas: ToolSchema[]): OpenAI.Chat.ChatCompletionTool[] {
  return toolSchemas.map((schema) => ({
    type: 'function',
    function: { name: schema.name, description: schema.description, parameters: schema.parameters },
  }))
}

function buildMessages(params: CallModelParams): OpenAI.Chat.ChatCompletionMessageParam[] {
  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: params.userMessage },
  ]

  params.priorToolCalls.forEach(({ call, result }, index) => {
    const toolCallId = `call_${index}`
    messages.push({
      role: 'assistant',
      content: null,
      tool_calls: [
        {
          id: toolCallId,
          type: 'function',
          function: { name: call.name, arguments: JSON.stringify(call.arguments) },
        },
      ],
    })
    messages.push({ role: 'tool', tool_call_id: toolCallId, content: JSON.stringify(result) })
  })

  return messages
}

export function createOpenAiCallModel(
  apiKey: string,
  model: string = DEFAULT_OPENAI_MODEL,
  toolSchemas: ToolSchema[] = AI_TOOL_SCHEMAS,
): CallModel {
  const client = new OpenAI({ apiKey, dangerouslyAllowBrowser: true })

  return async (params: CallModelParams): Promise<ModelStep> => {
    const response = await client.chat.completions.create({
      model,
      messages: buildMessages(params),
      tools: toOpenAiTools(toolSchemas),
    })

    const message = response.choices[0]?.message
    const toolCalls = (message?.tool_calls ?? [])
      .filter((call) => call.type === 'function')
      .map((call) => ({
        name: call.function.name as ToolName,
        arguments: JSON.parse(call.function.arguments) as Record<string, unknown>,
      }))

    return {
      assistantText: message?.content ?? '',
      toolCalls,
      done: toolCalls.length === 0,
    }
  }
}
