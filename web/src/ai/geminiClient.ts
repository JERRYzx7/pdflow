import { GoogleGenAI, type Content, type FunctionDeclaration } from '@google/genai'
import { AI_TOOL_SCHEMAS, type ToolSchema, type ToolName } from '../core/aiTools'
import type { CallModel, CallModelParams, ModelStep } from './assistantLoop'

const SYSTEM_PROMPT =
  '你是 PDFlow 的文件編輯助理。只能透過提供的工具讀取頁面資訊與修改操作清單，不能直接存取檔案內容。' +
  '完成使用者的請求後，用一句話總結你做了什麼，不要再呼叫工具。'

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen'

function toGeminiTools(toolSchemas: ToolSchema[]): FunctionDeclaration[] {
  return toolSchemas.map((schema) => ({
    name: schema.name,
    description: schema.description,
    parametersJsonSchema: schema.parameters,
  }))
}

// Gemini's "thinking" models attach a thoughtSignature to each functionCall part and
// require it echoed back unchanged when that call is replayed in later turns of the same
// loop, or the API rejects the request. It's only available via the raw response parts
// (not the response.functionCalls convenience getter), so callers must capture and pass
// it back in alongside each prior tool call, indexed the same way priorToolCalls grows.
function buildContents(params: CallModelParams, thoughtSignatures: (string | undefined)[]): Content[] {
  const contents: Content[] = [{ role: 'user', parts: [{ text: params.userMessage }] }]

  params.priorToolCalls.forEach(({ call, result }, index) => {
    contents.push({
      role: 'model',
      parts: [
        { functionCall: { name: call.name, args: call.arguments }, thoughtSignature: thoughtSignatures[index] },
      ],
    })
    contents.push({
      role: 'user',
      parts: [{ functionResponse: { name: call.name, response: { output: result } } }],
    })
  })

  return contents
}

export function createGeminiCallModel(
  apiKey: string,
  model: string = DEFAULT_GEMINI_MODEL,
  toolSchemas: ToolSchema[] = AI_TOOL_SCHEMAS,
): CallModel {
  const client = new GoogleGenAI({ apiKey })
  const thoughtSignatures: (string | undefined)[] = []

  return async (params: CallModelParams): Promise<ModelStep> => {
    const response = await client.models.generateContent({
      model,
      contents: buildContents(params, thoughtSignatures),
      config: {
        systemInstruction: SYSTEM_PROMPT,
        tools: [{ functionDeclarations: toGeminiTools(toolSchemas) }],
      },
    })

    const functionCallParts = (response.candidates?.[0]?.content?.parts ?? []).filter((part) => part.functionCall)
    functionCallParts.forEach((part) => thoughtSignatures.push(part.thoughtSignature))

    const toolCalls = functionCallParts.map((part) => ({
      name: part.functionCall!.name as ToolName,
      arguments: (part.functionCall!.args ?? {}) as Record<string, unknown>,
    }))

    return {
      assistantText: response.text ?? '',
      toolCalls,
      done: toolCalls.length === 0,
    }
  }
}
