import { useState } from 'react'
import { MODEL_OPTIONS, type AiProvider, type useAssistant } from '../ai/useAssistant'
import './assistantPanel.css'

interface AssistantPanelProps {
  assistant: ReturnType<typeof useAssistant>
  onClose: () => void
}

export function AssistantPanel({ assistant, onClose }: AssistantPanelProps) {
  const [draft, setDraft] = useState('')

  function handleSend() {
    const text = draft.trim()
    if (!text || assistant.isRunning) return
    setDraft('')
    void assistant.sendMessage(text)
  }

  return (
    <div className="assistant-panel">
      <div className="assistant-panel__header">
        <h2>AI 助理</h2>
        <button type="button" onClick={onClose} title="關閉">
          ✕
        </button>
      </div>

      <div className="assistant-panel__settings">
        <label>
          供應商
          <select
            value={assistant.provider}
            onChange={(event) => assistant.setProvider(event.target.value as AiProvider)}
          >
            <option value="openai">OpenAI</option>
            <option value="anthropic">Anthropic</option>
            <option value="gemini">Gemini</option>
          </select>
        </label>
        <label>
          模型
          <select value={assistant.model} onChange={(event) => assistant.setModel(event.target.value)}>
            {MODEL_OPTIONS[assistant.provider].map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          API Key
          <input
            type="password"
            autoComplete="off"
            value={assistant.apiKey}
            onChange={(event) => assistant.setApiKey(event.target.value)}
            placeholder="只存在這個分頁的記憶體中，重新整理就要重新輸入"
          />
        </label>
      </div>

      <div className="assistant-panel__messages">
        {assistant.messages.map((message, index) => (
          <div key={index} className={`assistant-message assistant-message--${message.role}`}>
            {message.text}
          </div>
        ))}
        {assistant.isRunning && <div className="assistant-message assistant-message--assistant">思考中…</div>}
      </div>

      {assistant.preview && (
        <div className="assistant-panel__preview">
          <p>AI 做了以下變更（尚未套用）：</p>
          <ul>
            {assistant.preview.operations.map((operation, index) => (
              <li key={index}>{operation}</li>
            ))}
          </ul>
          <div className="assistant-panel__preview-actions">
            <button type="button" className="btn-primary" onClick={assistant.acceptPreview}>
              確認套用
            </button>
            <button type="button" onClick={assistant.rejectPreview}>
              放棄
            </button>
          </div>
        </div>
      )}

      <div className="assistant-panel__input">
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              handleSend()
            }
          }}
          placeholder="跟 AI 說你想怎麼調整這些頁面…"
        />
        <button type="button" className="btn-primary" onClick={handleSend} disabled={assistant.isRunning || !draft.trim()}>
          送出
        </button>
      </div>
    </div>
  )
}
