import { afterEach, describe, expect, it, vi } from 'vitest'

import type { StoryDocument } from '@aemeath-projects/trpg/story'

import { buildStoryApiUrl, fetchStoryDocument } from '@/services/storyApi'
import { StorySourceError } from '@/services/storySource'

import { makeDoc } from './fixtures'

const API_BASE = 'https://api.example.com'
const SLUG = '3f2c1b4a-0000-4000-8000-000000000001'

function withApiBase(value: string) {
  vi.stubEnv('VITE_AEMEATH_API_BASE', value)
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function envelope(data: unknown): { code: number; data: unknown; message: string } {
  return { code: 0, data, message: 'success' }
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('buildStoryApiUrl', () => {
  it('拼接公开日志 URL 并去掉基地址结尾斜杠', () => {
    withApiBase(`${API_BASE}///`)
    expect(buildStoryApiUrl(SLUG)).toBe(`${API_BASE}/api/trpg/story/${SLUG}`)
  })

  it('未配置基地址时抛 no-endpoint', () => {
    withApiBase('')
    expect(() => buildStoryApiUrl(SLUG)).toThrowError(
      expect.objectContaining({ kind: 'no-endpoint' }) as Error,
    )
  })
})

describe('fetchStoryDocument', () => {
  it('成功时返回文档，且只请求平台 API（不访问对象存储）', async () => {
    withApiBase(API_BASE)
    const doc = makeDoc()
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(envelope(doc)))
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchStoryDocument(SLUG)).resolves.toEqual(doc)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE}/api/trpg/story/${SLUG}`,
      expect.objectContaining({ signal: undefined }),
    )
  })

  it('404 映射为 not-found', async () => {
    withApiBase(API_BASE)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 404 })))

    await expect(fetchStoryDocument(SLUG)).rejects.toThrowError(
      expect.objectContaining({ kind: 'not-found' }) as Error,
    )
  })

  it('403 映射为 forbidden', async () => {
    withApiBase(API_BASE)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 403 })))

    await expect(fetchStoryDocument(SLUG)).rejects.toThrowError(
      expect.objectContaining({ kind: 'forbidden' }) as Error,
    )
  })

  it('其它非 2xx 映射为 http', async () => {
    withApiBase(API_BASE)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 500 })))

    await expect(fetchStoryDocument(SLUG)).rejects.toThrowError(
      expect.objectContaining({ kind: 'http' }) as Error,
    )
  })

  it('fetch 抛错映射为 network（含 CORS）', async () => {
    withApiBase(API_BASE)
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    await expect(fetchStoryDocument(SLUG)).rejects.toThrowError(
      expect.objectContaining({ kind: 'network' }) as Error,
    )
  })

  it('中止请求时原样抛出 AbortError', async () => {
    withApiBase(API_BASE)
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('Aborted', 'AbortError')))

    await expect(fetchStoryDocument(SLUG)).rejects.toSatisfy(
      (err: unknown) => err instanceof DOMException && !(err instanceof StorySourceError),
    )
  })

  it('信封 code != 0 映射为 http 并透出平台文案', async () => {
    withApiBase(API_BASE)
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ code: -1, message: '该日志尚未结束', data: null })),
    )

    await expect(fetchStoryDocument(SLUG)).rejects.toThrowError(
      expect.objectContaining({ kind: 'http', message: '该日志尚未结束' }) as Error,
    )
  })

  it('响应不是 JSON 时映射为 invalid', async () => {
    withApiBase(API_BASE)
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('<html>', { status: 200 })),
    )

    await expect(fetchStoryDocument(SLUG)).rejects.toThrowError(
      expect.objectContaining({ kind: 'invalid' }) as Error,
    )
  })

  it('缺少 meta.exportedAt 时映射为 invalid', async () => {
    withApiBase(API_BASE)
    const doc = makeDoc() as unknown as { meta: Record<string, unknown> }
    delete doc.meta.exportedAt
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(envelope(doc))))

    await expect(fetchStoryDocument(SLUG)).rejects.toThrowError(
      expect.objectContaining({ kind: 'invalid' }) as Error,
    )
  })

  it('entryCount 与实际条目数不一致时映射为 invalid', async () => {
    withApiBase(API_BASE)
    const doc = makeDoc() as StoryDocument
    const broken = { ...doc, meta: { ...doc.meta, entryCount: doc.entries.length + 1 } }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(envelope(broken))))

    await expect(fetchStoryDocument(SLUG)).rejects.toThrowError(
      expect.objectContaining({ kind: 'invalid' }) as Error,
    )
  })

  it('entries[].actor 下标越界时映射为 invalid', async () => {
    withApiBase(API_BASE)
    const doc = makeDoc() as StoryDocument
    const broken = {
      ...doc,
      entries: doc.entries.map((entry, i) => (i === 0 ? { ...entry, actor: 99 } : entry)),
    }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(envelope(broken))))

    await expect(fetchStoryDocument(SLUG)).rejects.toThrowError(
      expect.objectContaining({ kind: 'invalid' }) as Error,
    )
  })
})
