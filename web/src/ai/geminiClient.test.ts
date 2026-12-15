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

  it('replays a tool call\'s thought signature when the loop continues to a second step', async () => {
    generateContentMock.mockResolvedValueOnce({
      text: undefined,
      candidates: [
        {
          content: {
            parts: [
              {
                functionCall: { name: 'delete_pages', args: { pageIds: ['b'] } },
                thoughtSignature: 'sig-abc',
              },
            ],
          },
        },
      ],
    })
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
        expect.objectContaining({
          role: 'model',
          parts: [
            {
              functionCall: { name: 'delete_pages', args: { pageIds: ['b'] } },
              thoughtSignature: 'sig-abc',
            },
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

  it('replays prior tool calls as model/user content turns', async () => {
    generateContentMock.mockResolvedValueOnce({ text: '好的', functionCalls: undefined })

    const callModel = createGeminiCallModel('gm-test')
    await callModel({
      pageSummary: [],
      userMessage: '刪掉第二頁',
      priorToolCalls: [{ call: { name: 'delete_pages', arguments: { pageIds: ['b'] } }, result: { ok: true } }],
    })

    const requestArgs = generateContentMock.mock.calls.at(-1)?.[0]
    expect(requestArgs.contents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          role: 'model',
          parts: [{ functionCall: { name: 'delete_pages', args: { pageIds: ['b'] } } }],
        }),
        expect.objectContaining({
          role: 'user',
          parts: [{ functionResponse: { name: 'delete_pages', response: { output: { ok: true } } } }],
        }),
      ]),
    )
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
