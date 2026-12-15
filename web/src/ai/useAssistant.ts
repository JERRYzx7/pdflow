import { useCallback, useState } from 'react'
import type { OperationListState } from '../core/types'
import { extractPageText } from '../workbench/extractPageText'
import { isDesktopRuntime } from '../workbench/runtimeMode'
import type { WorkbenchFile } from '../workbench/types'
import { createAnthropicCallModel, DEFAULT_ANTHROPIC_MODEL } from './anthropicClient'
import { createGeminiCallModel, DEFAULT_GEMINI_MODEL } from './geminiClient'
import { resolveAssistantRuntimeConfig } from './assistantRuntimeConfig'
import { runAssistantLoop, type AssistantLoopResult } from './assistantLoop'
import { createOpenAiCallModel, DEFAULT_OPENAI_MODEL } from './openaiClient'

export type AiProvider = 'openai' | 'anthropic' | 'gemini'

export interface ModelOption {
  value: string
  label: string
}

export const MODEL_OPTIONS: Record<AiProvider, ModelOption[]> = {
  openai: [
    { value: DEFAULT_OPENAI_MODEL, label: 'GPT-4o mini（快速／便宜）' },
    { value: 'gpt-4o', label: 'GPT-4o（較強）' },
    { value: 'gpt-4.1-mini', label: 'GPT-4.1 mini' },
  ],
  anthropic: [
    { value: DEFAULT_ANTHROPIC_MODEL, label: 'Claude Haiku 5.5（快速／便宜）' },
    { value: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5（平衡）' },
    { value: 'claude-opus-5-5', label: 'Claude Opus 5.5（最強）' },
  ],
  gemini: [
    { value: DEFAULT_GEMINI_MODEL, label: 'Gemini 4 Hydrogen（最新，免費額度可用）' },
    { value: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash' },
    { value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite（更快／更便宜）' },
    { value: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash Lite（較舊）' },
  ],
}

const DEFAULT_MODEL_BY_PROVIDER: Record<AiProvider, string> = {
  openai: DEFAULT_OPENAI_MODEL,
  anthropic: DEFAULT_ANTHROPIC_MODEL,
  gemini: DEFAULT_GEMINI_MODEL,
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'error'
  text: string
}

export interface AssistantPreview {
  state: OperationListState
  operations: string[]
}

/**
 * The web build caps the loop to one tool call (see assistantRuntimeConfig), so a turn
 * where the model only looked at the pages (get_pages, no mutation) ends with no operations
 * and, since models send content: null alongside a tool call, often no text either. Opening
 * an empty preview there just gives the user a confirm button with nothing to confirm.
 */
export function resolveAssistantReply(
  result: AssistantLoopResult,
  priorPreview: AssistantPreview | null,
): { preview: AssistantPreview | null; message: ChatMessage } {
  const text = result.assistantText.trim()

  if (result.operations.length === 0) {
    return {
      preview: priorPreview,
      message: { role: 'assistant', text: text || '這次沒有提出可套用的變更，可以換個方式具體說明你想怎麼調整這些頁面。' },
    }
  }

  return {
    preview: {
      state: result.finalState,
      operations: [...(priorPreview?.operations ?? []), ...result.operations],
    },
    message: { role: 'assistant', text: text || '已提出變更，請確認是否套用。' },
  }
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
  const [provider, setProviderState] = useState<AiProvider>('openai')
  const [model, setModel] = useState(DEFAULT_MODEL_BY_PROVIDER.openai)
  const [apiKey, setApiKey] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [preview, setPreview] = useState<AssistantPreview | null>(null)
  const [isRunning, setIsRunning] = useState(false)

  const setProvider = useCallback((next: AiProvider) => {
    setProviderState(next)
    setModel(DEFAULT_MODEL_BY_PROVIDER[next])
  }, [])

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
            ? createOpenAiCallModel(apiKey, model, toolSchemas)
            : provider === 'anthropic'
              ? createAnthropicCallModel(apiKey, model, toolSchemas)
              : createGeminiCallModel(apiKey, model, toolSchemas)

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

        const { preview: nextPreview, message } = resolveAssistantReply(result, preview)
        setPreview(nextPreview)
        setMessages((prev) => [...prev, message])
      } catch (err) {
        setMessages((prev) => [...prev, { role: 'error', text: err instanceof Error ? err.message : String(err) }])
      } finally {
        setIsRunning(false)
      }
    },
    [apiKey, provider, model, state, files, preview, pendingSignatureImage],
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
    model,
    setModel,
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
