import { describe, expect, it, vi } from 'vitest'

const createMock = vi.fn()
vi.mock('@anthropic-ai/sdk', () => ({
  default: vi.fn().mockImplementation(function FakeAnthropic(this: unknown) {
    Object.assign(this as object, { messages: { create: createMock } })
  }),
}))

const { createAnthropicCallModel } = await import('./anthropicClient')

describe('createAnthropicCallModel', () => {
  it('parses a tool-use response into pending tool calls', async () => {
    createMock.mockResolvedValueOnce({
      content: [{ type: 'tool_use', id: 'toolu_1', name: 'rotate_pages', input: { pageIds: ['a'], by: 90 } }],
    })

    const callModel = createAnthropicCallModel('sk-ant-test')
    const step = await callModel({ pageSummary: [], userMessage: '轉正第一頁', priorToolCalls: [] })

    expect(step.done).toBe(false)
    expect(step.toolCalls).toEqual([{ name: 'rotate_pages', arguments: { pageIds: ['a'], by: 90 } }])
  })

  it('treats a text-only response as the final answer', async () => {
    createMock.mockResolvedValueOnce({ content: [{ type: 'text', text: '完成了。' }] })

    const callModel = createAnthropicCallModel('sk-ant-test')
    const step = await callModel({ pageSummary: [], userMessage: '謝謝', priorToolCalls: [] })

    expect(step).toEqual({ assistantText: '完成了。', toolCalls: [], done: true })
  })

  it('replays prior tool calls as assistant tool_use / user tool_result message pairs', async () => {
    createMock.mockResolvedValueOnce({ content: [{ type: 'text', text: '好的' }] })

    const callModel = createAnthropicCallModel('sk-ant-test')
    await callModel({
      pageSummary: [],
      userMessage: '刪掉第二頁',
      priorToolCalls: [{ call: { name: 'delete_pages', arguments: { pageIds: ['b'] } }, result: { ok: true } }],
    })

    const requestArgs = createMock.mock.calls.at(-1)?.[0]
    expect(requestArgs.messages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          role: 'assistant',
          content: [expect.objectContaining({ type: 'tool_use', name: 'delete_pages' })],
        }),
        expect.objectContaining({
          role: 'user',
          content: [expect.objectContaining({ type: 'tool_result', content: JSON.stringify({ ok: true }) })],
        }),
      ]),
    )
  })

  it('only offers the given tool schemas to the model when a restricted set is passed', async () => {
    createMock.mockResolvedValueOnce({ content: [{ type: 'text', text: '完成了。' }] })

    const callModel = createAnthropicCallModel('sk-ant-test', undefined, [
      { name: 'get_pages', description: '', parameters: { type: 'object', properties: {}, required: [] } },
      { name: 'delete_pages', description: '', parameters: { type: 'object', properties: {}, required: [] } },
    ])
    await callModel({ pageSummary: [], userMessage: '刪掉第二頁', priorToolCalls: [] })

    const requestArgs = createMock.mock.calls.at(-1)?.[0]
    expect(requestArgs.tools.map((t: { name: string }) => t.name)).toEqual(['get_pages', 'delete_pages'])
  })
})
