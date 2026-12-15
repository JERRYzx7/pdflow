import { useCallback, useState } from 'react'
import type { OperationListState } from '../core/types'
import { extractPageText } from '../workbench/extractPageText'
import { isDesktopRuntime } from '../workbench/runtimeMode'
import type { WorkbenchFile } from '../workbench/types'
import { createAnthropicCallModel } from './anthropicClient'
import { createGeminiCallModel } from './geminiClient'
import { resolveAssistantRuntimeConfig } from './assistantRuntimeConfig'
import { runAssistantLoop } from './assistantLoop'
import { createOpenAiCallModel } from './openaiClient'

export type AiProvider = 'openai' | 'anthropic' | 'gemini'

export interface ChatMessage {
  role: 'user' | 'assistant' | 'error'
  text: string
}

export interface AssistantPreview {
  state: OperationListState
  operations: string[]
}

interface UseAssistantParams {
  state: OperationListState
  files: WorkbenchFile[]
  onConfirm: (state: OperationListState) => void
  pendingSignatureImage: Uint8Array | null
}

async function buildTextByPageId(state: OperationListState, files: WorkbenchFile[]): Promise<Map<string, string>> {
  const filesById = new Map(files.map((f) => [f.id, f]))
  const entries = await Promise.all(
    state.pages.map(async (page) => {
      const file = filesById.get(page.sourceFileId)
      if (!file || file.kind !== 'pdf') return [page.id, ''] as const
      return [page.id, await extractPageText(file.id, file.bytes, page.sourcePageIndex)] as const
    }),
  )
  return new Map(entries)
}

export function useAssistant({ state, files, onConfirm, pendingSignatureImage }: UseAssistantParams) {
  const [provider, setProvider] = useState<AiProvider>('openai')
  const [apiKey, setApiKey] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [preview, setPreview] = useState<AssistantPreview | null>(null)
  const [isRunning, setIsRunning] = useState(false)

  const sendMessage = useCallback(
    async (userMessage: string) => {
      if (!apiKey.trim()) {
        setMessages((prev) => [...prev, { role: 'error', text: '請先輸入 API Key。' }])
        return
      }

      setMessages((prev) => [...prev, { role: 'user', text: userMessage }])
      setIsRunning(true)
      try {
        const baseState = preview?.state ?? state
        const fileNamesById = new Map(files.map((f) => [f.id, f.name]))
        const textByPageId = await buildTextByPageId(baseState, files)
        const { toolSchemas, maxSteps, maxToolCalls } = resolveAssistantRuntimeConfig(isDesktopRuntime())
        const callModel =
          provider === 'openai'
            ? createOpenAiCallModel(apiKey, undefined, toolSchemas)
            : provider === 'anthropic'
              ? createAnthropicCallModel(apiKey, undefined, toolSchemas)
              : createGeminiCallModel(apiKey, undefined, toolSchemas)

        const result = await runAssistantLoop(
          baseState,
          fileNamesById,
          textByPageId,
          userMessage,
          callModel,
          maxSteps,
          pendingSignatureImage ? { pendingSignatureImage } : {},
          maxToolCalls,
        )

        setPreview({
          state: result.finalState,
          operations: [...(preview?.operations ?? []), ...result.operations],
        })
        setMessages((prev) => [...prev, { role: 'assistant', text: result.assistantText }])
      } catch (err) {
        setMessages((prev) => [...prev, { role: 'error', text: err instanceof Error ? err.message : String(err) }])
      } finally {
        setIsRunning(false)
      }
    },
    [apiKey, provider, state, files, preview, pendingSignatureImage],
  )

  const acceptPreview = useCallback(() => {
    if (!preview) return
    onConfirm(preview.state)
    setPreview(null)
  }, [preview, onConfirm])

  const rejectPreview = useCallback(() => setPreview(null), [])

  return {
    provider,
    setProvider,
    apiKey,
    setApiKey,
    messages,
    preview,
    isRunning,
    sendMessage,
    acceptPreview,
    rejectPreview,
  }
}
