import { GoogleGenAI, type Content, type FunctionDeclaration, type Part } from '@google/genai'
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

interface RecordedStep {
  parts: Part[]
  callCount: number
}

// Gemini's "thinking" models attach a thoughtSignature to parts of a tool-calling turn
// (sometimes on a thought-only part, sometimes on the functionCall part itself) and
// require the whole turn echoed back byte-for-byte when it's replayed later in the same
// loop, or the API 400s. So each step's raw response parts are kept verbatim rather than
// reconstructed, and replayed grouped exactly as they came back: one model turn per step
// (which may hold several functionCall parts if the model batched them), followed by one
// user turn holding a matching functionResponse part per call, in order.
function buildContents(params: CallModelParams, steps: RecordedStep[]): Content[] {
  const contents: Content[] = [{ role: 'user', parts: [{ text: params.userMessage }] }]

  let callIndex = 0
  for (const step of steps) {
    contents.push({ role: 'model', parts: step.parts })
    const responseParts: Part[] = []
    for (let i = 0; i < step.callCount; i++) {
      const { call, result } = params.priorToolCalls[callIndex]
      responseParts.push({ functionResponse: { name: call.name, response: { output: result } } })
      callIndex++
    }
    contents.push({ role: 'user', parts: responseParts })
  }

  return contents
}

export function createGeminiCallModel(
  apiKey: string,
  model: string = DEFAULT_GEMINI_MODEL,
  toolSchemas: ToolSchema[] = AI_TOOL_SCHEMAS,
): CallModel {
  const client = new GoogleGenAI({ apiKey })
  const steps: RecordedStep[] = []

  return async (params: CallModelParams): Promise<ModelStep> => {
    const response = await client.models.generateContent({
      model,
      contents: buildContents(params, steps),
      config: {
        systemInstruction: SYSTEM_PROMPT,
        tools: [{ functionDeclarations: toGeminiTools(toolSchemas) }],
      },
    })

    const parts = response.candidates?.[0]?.content?.parts ?? []
    const functionCallParts = parts.filter((part) => part.functionCall)
    if (functionCallParts.length > 0) {
      steps.push({ parts, callCount: functionCallParts.length })
    }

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
