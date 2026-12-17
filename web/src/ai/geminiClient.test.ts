import { describe, expect, it, vi } from 'vitest'

const generateContentMock = vi.fn()
vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn().mockImplementation(function FakeGoogleGenAI(this: unknown) {
    Object.assign(this as object, { models: { generateContent: generateContentMock } })
  }),
}))

const { createGeminiCallModel } = await import('./geminiClient')

describe('createGeminiCallModel', () => {
  it('parses a tool-call response into pending tool calls', async () => {
    generateContentMock.mockResolvedValueOnce({
      text: undefined,
      candidates: [
        { content: { parts: [{ functionCall: { name: 'rotate_pages', args: { pageIds: ['a'], by: 90 } } }] } },
      ],
    })

    const callModel = createGeminiCallModel('gm-test')
    const step = await callModel({ pageSummary: [], userMessage: '轉正第一頁', priorToolCalls: [] })

    expect(step.done).toBe(false)
    expect(step.toolCalls).toEqual([{ name: 'rotate_pages', arguments: { pageIds: ['a'], by: 90 } }])
  })

  it('replays a step\'s response parts verbatim, including a thought-only part with no functionCall', async () => {
    const firstResponseParts = [
      { thought: true, thoughtSignature: 'sig-thought', text: '我先看看要刪哪些頁。' },
      {
        functionCall: { name: 'delete_pages', args: { pageIds: ['b'] } },
        thoughtSignature: 'sig-call',
      },
    ]
    generateContentMock.mockResolvedValueOnce({ text: undefined, candidates: [{ content: { parts: firstResponseParts } }] })
    generateContentMock.mockResolvedValueOnce({ text: '好的', candidates: [] })

    const callModel = createGeminiCallModel('gm-test')
    const first = await callModel({ pageSummary: [], userMessage: '刪掉第二頁', priorToolCalls: [] })
    await callModel({
      pageSummary: [],
      userMessage: '刪掉第二頁',
      priorToolCalls: [{ call: first.toolCalls[0], result: { ok: true } }],
    })

    const secondRequestArgs = generateContentMock.mock.calls.at(-1)?.[0]
    expect(secondRequestArgs.contents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ role: 'model', parts: firstResponseParts }),
      ]),
    )
  })

  it('groups multiple tool calls from the same step into one model turn and one grouped response turn', async () => {
    const firstResponseParts = [
      { functionCall: { name: 'delete_pages', args: { pageIds: ['b'] } } },
      { functionCall: { name: 'rotate_pages', args: { pageIds: ['c'], by: 90 } } },
    ]
    generateContentMock.mockResolvedValueOnce({ text: undefined, candidates: [{ content: { parts: firstResponseParts } }] })
    generateContentMock.mockResolvedValueOnce({ text: '好的', candidates: [] })

    const callModel = createGeminiCallModel('gm-test')
    const first = await callModel({ pageSummary: [], userMessage: '刪掉第二頁並旋轉第三頁', priorToolCalls: [] })
    expect(first.toolCalls).toHaveLength(2)

    await callModel({
      pageSummary: [],
      userMessage: '刪掉第二頁並旋轉第三頁',
      priorToolCalls: [
        { call: first.toolCalls[0], result: { ok: true } },
        { call: first.toolCalls[1], result: { ok: true } },
      ],
    })

    const secondRequestArgs = generateContentMock.mock.calls.at(-1)?.[0]
    expect(secondRequestArgs.contents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ role: 'model', parts: firstResponseParts }),
        expect.objectContaining({
          role: 'user',
          parts: [
            { functionResponse: { name: 'delete_pages', response: { output: { ok: true } } } },
            { functionResponse: { name: 'rotate_pages', response: { output: { ok: true } } } },
          ],
        }),
      ]),
    )
  })

  it('treats a plain-text response with no tool calls as the final answer', async () => {
    generateContentMock.mockResolvedValueOnce({ text: '完成了。', functionCalls: undefined })

    const callModel = createGeminiCallModel('gm-test')
    const step = await callModel({ pageSummary: [], userMessage: '謝謝', priorToolCalls: [] })

    expect(step).toEqual({ assistantText: '完成了。', toolCalls: [], done: true })
  })

  it('only offers the given tool schemas to the model when a restricted set is passed', async () => {
    generateContentMock.mockResolvedValueOnce({ text: '完成了。', functionCalls: undefined })

    const callModel = createGeminiCallModel('gm-test', undefined, [
      { name: 'get_pages', description: '', parameters: { type: 'object', properties: {}, required: [] } },
      { name: 'delete_pages', description: '', parameters: { type: 'object', properties: {}, required: [] } },
    ])
    await callModel({ pageSummary: [], userMessage: '刪掉第二頁', priorToolCalls: [] })

    const requestArgs = generateContentMock.mock.calls.at(-1)?.[0]
    expect(
      requestArgs.config.tools[0].functionDeclarations.map((d: { name: string }) => d.name),
    ).toEqual(['get_pages', 'delete_pages'])
  })
})
