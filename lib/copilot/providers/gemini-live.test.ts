import { beforeEach, describe, expect, it, vi } from 'vitest'

interface Callbacks {
  onopen(): void
  onmessage(message: unknown): void
  onerror(error: { message?: string }): void
  onclose(): void
}

const connections: Array<{
  callbacks: Callbacks
  config: Record<string, unknown>
  session: {
    sendRealtimeInput: ReturnType<typeof vi.fn>
    sendClientContent: ReturnType<typeof vi.fn>
    sendToolResponse: ReturnType<typeof vi.fn>
    close: ReturnType<typeof vi.fn>
  }
}> = []

vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    live = {
      connect: vi.fn(async ({ callbacks, config }: { callbacks: Callbacks; config: Record<string, unknown> }) => {
        const session = {
          sendRealtimeInput: vi.fn(),
          sendClientContent: vi.fn(),
          sendToolResponse: vi.fn(),
          close: vi.fn(),
        }
        connections.push({ callbacks, config, session })
        callbacks.onopen()
        return session
      }),
    }
  },
}))

import { GeminiLiveProvider } from './gemini-live'
import type { RealtimeProviderConfig } from '../types'

const cfg: RealtimeProviderConfig = {
  connection: {
    token: 'token',
    vendorModelId: 'gemini-3.1-flash-live-preview',
    provider: 'gemini-live',
    maxSessionSecs: 600,
    frameFpsCap: 2,
  },
  tools: [],
  vendorConfig: {},
}

const settle = async () => {
  await Promise.resolve()
  await Promise.resolve()
}

beforeEach(() => {
  connections.length = 0
})

describe('GeminiLiveProvider connection epochs', () => {
  it('waits for setupComplete and flushes rolling audio plus only the newest video frame', async () => {
    const provider = new GeminiLiveProvider()
    const connected = provider.connect(cfg)
    await settle()
    provider.sendAudioChunk('AAAA')
    provider.sendVideoFrame('old', 'image/png')
    provider.sendVideoFrame('new', 'image/png')
    expect(connections[0].session.sendRealtimeInput).not.toHaveBeenCalled()

    connections[0].callbacks.onmessage({ setupComplete: {} })
    await connected
    expect(connections[0].session.sendRealtimeInput.mock.calls).toEqual([
      [{ audio: { data: 'AAAA', mimeType: 'audio/pcm;rate=16000' } }],
      [{ video: { data: 'new', mimeType: 'image/png' } }],
    ])
  })

  it('rejects stale callbacks and closes the exact pending handle', async () => {
    const provider = new GeminiLiveProvider()
    const connected = provider.connect(cfg)
    await settle()
    const first = connections[0]
    await provider.close()
    expect(first.session.close).toHaveBeenCalledTimes(1)
    first.callbacks.onmessage({
      serverContent: {
        modelTurn: { parts: [{ inlineData: { data: 'late', mimeType: 'audio/pcm' } }] },
      },
    })
    const output = vi.fn()
    provider.onAudioOutput = output
    expect(output).not.toHaveBeenCalled()
    await expect(connected).rejects.toThrow()
  })

  it('resumes with the current handle and ignores stale pre-reconnect messages', async () => {
    const provider = new GeminiLiveProvider()
    const output = vi.fn()
    provider.onAudioOutput = output
    const connected = provider.connect(cfg)
    await settle()
    connections[0].callbacks.onmessage({ setupComplete: {} })
    await connected
    connections[0].callbacks.onmessage({
      sessionResumptionUpdate: { resumable: true, newHandle: 'resume-1' },
    })
    const staleCallbacks = connections[0].callbacks
    staleCallbacks.onclose()
    await settle()
    expect(connections[1].config).toMatchObject({ sessionResumption: { handle: 'resume-1' } })

    staleCallbacks.onmessage({
      serverContent: {
        modelTurn: { parts: [{ inlineData: { data: 'stale', mimeType: 'audio/pcm' } }] },
      },
    })
    expect(output).not.toHaveBeenCalled()
    connections[1].callbacks.onmessage({ setupComplete: {} })
  })

  it('queues an async tool result across reconnect and delivers it once after resumption', async () => {
    const provider = new GeminiLiveProvider()
    let resolveTool!: (value: Record<string, unknown>) => void
    provider.onToolCall = () =>
      new Promise(resolve => {
        resolveTool = resolve
      })
    const connected = provider.connect(cfg)
    await settle()
    connections[0].callbacks.onmessage({ setupComplete: {} })
    await connected
    connections[0].callbacks.onmessage({
      sessionResumptionUpdate: { resumable: true, newHandle: 'resume-tool' },
    })
    connections[0].callbacks.onmessage({
      toolCall: { functionCalls: [{ id: 'tool-1', name: 'query_knowledge', args: {} }] },
    })
    connections[0].callbacks.onclose()
    await settle()
    resolveTool({ result: 'ready' })
    await settle()
    expect(connections[0].session.sendToolResponse).not.toHaveBeenCalled()
    expect(connections[1].session.sendToolResponse).not.toHaveBeenCalled()

    connections[1].callbacks.onmessage({ setupComplete: {} })
    await settle()
    expect(connections[1].session.sendToolResponse).toHaveBeenCalledTimes(1)
    expect(connections[1].session.sendToolResponse).toHaveBeenCalledWith({
      functionResponses: [
        {
          id: 'tool-1',
          name: 'query_knowledge',
          response: { result: 'ready', scheduling: 'INTERRUPT' },
        },
      ],
    })
  })
})

describe('GeminiLiveProvider response epochs and echo', () => {
  it('drops late canceled audio until fresh input and allocates a new response epoch', async () => {
    const provider = new GeminiLiveProvider()
    const audio: Array<{ data: string; epoch: number }> = []
    provider.onAudioOutput = (data, meta) => audio.push({ data, epoch: meta.responseEpoch })
    const connected = provider.connect(cfg)
    await settle()
    connections[0].callbacks.onmessage({ setupComplete: {} })
    await connected

    connections[0].callbacks.onmessage({
      serverContent: { modelTurn: { parts: [{ inlineData: { data: 'first', mimeType: 'audio/pcm' } }] } },
    })
    connections[0].callbacks.onmessage({
      serverContent: { interrupted: true },
    })
    connections[0].callbacks.onmessage({
      serverContent: { modelTurn: { parts: [{ inlineData: { data: 'late', mimeType: 'audio/pcm' } }] } },
    })
    connections[0].callbacks.onmessage({
      serverContent: {
        inputTranscription: { text: 'Nova, stop' },
        modelTurn: { parts: [{ inlineData: { data: 'fresh', mimeType: 'audio/pcm' } }] },
      },
    })

    expect(audio).toEqual([
      { data: 'first', epoch: 1 },
      { data: 'fresh', epoch: 2 },
    ])
  })

  it('plays the reply when the barge-in words arrived before the interrupted flag', async () => {
    const provider = new GeminiLiveProvider()
    const audio: string[] = []
    provider.onAudioOutput = data => audio.push(data)
    const connected = provider.connect(cfg)
    await settle()
    connections[0].callbacks.onmessage({ setupComplete: {} })
    await connected

    connections[0].callbacks.onmessage({
      serverContent: { modelTurn: { parts: [{ inlineData: { data: 'first', mimeType: 'audio/pcm' } }] } },
    })
    connections[0].callbacks.onmessage({ serverContent: { inputTranscription: { text: 'no te escucho' } } })
    connections[0].callbacks.onmessage({ serverContent: { interrupted: true } })
    connections[0].callbacks.onmessage({
      serverContent: { modelTurn: { parts: [{ inlineData: { data: 'answer', mimeType: 'audio/pcm' } }] } },
    })

    expect(audio).toEqual(['first', 'answer'])
  })

  it('plays a proactive nudge reply after an interruption with no new speech', async () => {
    const provider = new GeminiLiveProvider()
    const audio: string[] = []
    provider.onAudioOutput = data => audio.push(data)
    const connected = provider.connect(cfg)
    await settle()
    connections[0].callbacks.onmessage({ setupComplete: {} })
    await connected

    connections[0].callbacks.onmessage({ serverContent: { interrupted: true } })
    provider.nudge('screen changed')
    connections[0].callbacks.onmessage({
      serverContent: { modelTurn: { parts: [{ inlineData: { data: 'cue', mimeType: 'audio/pcm' } }] } },
    })

    expect(audio).toEqual(['cue'])
  })

  it.each([
    ['let me check that now stop please', 'let me check that now', 'stop please'],
    ['dejame revisar eso ahora no espera', 'déjame revisar eso ahora', 'no espera'],
    ['let me check that now no espera', 'let me check that now', 'no espera'],
  ])('preserves a real interruption after echoed speech: %s', async (heard, spoken, suffix) => {
    const provider = new GeminiLiveProvider()
    const transcripts: string[] = []
    provider.onTranscript = turn => {
      if (turn.role === 'user') transcripts.push(turn.text)
    }
    const connected = provider.connect(cfg)
    await settle()
    connections[0].callbacks.onmessage({ setupComplete: {} })
    await connected
    connections[0].callbacks.onmessage({
      serverContent: { outputTranscription: { text: spoken } },
    })
    connections[0].callbacks.onmessage({
      serverContent: { interrupted: true, inputTranscription: { text: heard } },
    })
    expect(transcripts.at(-1)).toBe(suffix)
  })
})
