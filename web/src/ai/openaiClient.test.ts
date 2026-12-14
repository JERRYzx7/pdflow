import { describe, expect, it, vi } from 'vitest'

const createMock = vi.fn()
vi.mock('openai', () => ({
  default: vi.fn().mockImplementation(function FakeOpenAI(this: unknown) {
    Object.assign(this as object, { chat: { completions: { create: createMock } } })
  }),
}))

const { createOpenAiCallModel } = await import('./openaiClient')

describe('createOpenAiCallModel', () => {
  it('parses a tool-call response into pending tool calls', async () => {
    createMock.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: null,
            tool_calls: [
              {
                id: 'call_1',
                type: 'function',
                function: { name: 'rotate_pages', arguments: '{"pageIds":["a"],"by":90}' },
              },
            ],
          },
        },
      ],
    })

    const callModel = createOpenAiCallModel('sk-test')
    const step = await callModel({ pageSummary: [], userMessage: '轉正第一頁', priorToolCalls: [] })

    expect(step.done).toBe(false)
    expect(step.toolCalls).toEqual([{ name: 'rotate_pages', arguments: { pageIds: ['a'], by: 90 } }])
  })

  it('treats a plain-text response with no tool calls as the final answer', async () => {
    createMock.mockResolvedValueOnce({ choices: [{ message: { content: '完成了。', tool_calls: [] } }] })

    const callModel = createOpenAiCallModel('sk-test')
    const step = await callModel({ pageSummary: [], userMessage: '謝謝', priorToolCalls: [] })

    expect(step).toEqual({ assistantText: '完成了。', toolCalls: [], done: true })
  })

  it('replays prior tool calls as assistant/tool message pairs', async () => {
    createMock.mockResolvedValueOnce({ choices: [{ message: { content: '好的', tool_calls: [] } }] })

    const callModel = createOpenAiCallModel('sk-test')
    await callModel({
      pageSummary: [],
      userMessage: '刪掉第二頁',
      priorToolCalls: [{ call: { name: 'delete_pages', arguments: { pageIds: ['b'] } }, result: { ok: true } }],
    })

    const requestArgs = createMock.mock.calls.at(-1)?.[0]
    expect(requestArgs.messages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ role: 'assistant', tool_calls: expect.any(Array) }),
        expect.objectContaining({ role: 'tool', content: JSON.stringify({ ok: true }) }),
      ]),
    )
  })

  it('only offers the given tool schemas to the model when a restricted set is passed', async () => {
    createMock.mockResolvedValueOnce({ choices: [{ message: { content: '完成了。', tool_calls: [] } }] })

    const callModel = createOpenAiCallModel('sk-test', undefined, [
      { name: 'get_pages', description: '', parameters: { type: 'object', properties: {}, required: [] } },
      { name: 'delete_pages', description: '', parameters: { type: 'object', properties: {}, required: [] } },
    ])
    await callModel({ pageSummary: [], userMessage: '刪掉第二頁', priorToolCalls: [] })

    const requestArgs = createMock.mock.calls.at(-1)?.[0]
    expect(requestArgs.tools.map((t: { function: { name: string } }) => t.function.name)).toEqual([
      'get_pages',
      'delete_pages',
    ])
  })
})
