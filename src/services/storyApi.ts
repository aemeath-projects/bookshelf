/**
 * 平台公开 JSON API 的获取层。
 *
 * 分享页不再经对象存储读取 `.story`：只请求 `${VITE_AEMEATH_API_BASE}/api/trpg/story/:slug`，
 * 由平台返回与 `.story` 归档同构的 `StoryDocument`。这样分享链接不会把阅读行为暴露给
 * 第三方 CDN，也不需要浏览器端持有任何签名或密钥。
 *
 * 本层只负责「拿到并校验 JSON」，渲染与下标兜底仍在 `useStoryIndex`。
 */
import {
  StoryFormatError,
  assertValidV1Document,
} from '@aemeath-projects/trpg/story'
import type { StoryDocument } from '@aemeath-projects/trpg/story'

import { StorySourceError } from './storySource'

/** 平台 API 基地址，未配置时为空串。 */
export function getApiBase(): string {
  return (import.meta.env.VITE_AEMEATH_API_BASE ?? '').replace(/\/+$/, '')
}

export function hasApiBase(): boolean {
  return getApiBase() !== ''
}

/** 拼公开日志 URL。基地址未配置时抛出可操作的 `no-endpoint`。 */
export function buildStoryApiUrl(shareSlug: string): string {
  const base = getApiBase()
  if (base === '') {
    throw new StorySourceError('no-endpoint', '未配置平台 API 地址（VITE_AEMEATH_API_BASE）')
  }
  return `${base}/api/trpg/story/${encodeURIComponent(shareSlug)}`
}

/** 统一信封中本层关心的字段。 */
interface ApiEnvelope {
  readonly code?: unknown
  readonly data?: unknown
  readonly message?: unknown
}

/**
 * 校验平台返回的数据满足 `StoryDocument` 合同。
 *
 * `assertValidV1Document` 负责 actors / characters / entries 的数组下标与基础字段；
 * 这里补上 API 合同额外要求的两条：`meta.exportedAt` 必填、`meta.entryCount` 与
 * 实际条目数一致。两者不一致说明数据被截断，静默渲染会误导读者。
 */
function assertStoryDocument(value: unknown): asserts value is StoryDocument {
  assertValidV1Document(value)
  const doc = value as StoryDocument
  if (typeof doc.meta.exportedAt !== 'number' || !Number.isFinite(doc.meta.exportedAt)) {
    throw new StoryFormatError('StoryDocument 缺少 meta.exportedAt')
  }
  if (doc.meta.entryCount !== doc.entries.length) {
    throw new StoryFormatError(
      `StoryDocument 的 meta.entryCount（${String(doc.meta.entryCount)}）` +
        `与 entries 条数（${String(doc.entries.length)}）不一致`,
    )
  }
}

/**
 * 按 share slug 取公开日志文档。
 *
 * @throws {StorySourceError} `not-found`（404）/ `forbidden`（401、403）/ `network`
 *   （请求未完成，含 CORS）/ `http`（其它非 2xx 或信封 code != 0）/ `invalid`
 *   （JSON 或 StoryDocument 结构不合法）
 */
export async function fetchStoryDocument(
  shareSlug: string,
  signal?: AbortSignal,
): Promise<StoryDocument> {
  const url = buildStoryApiUrl(shareSlug)

  let res: Response
  try {
    res = await fetch(url, { signal })
  } catch (err) {
    // AbortError 是调用方主动取消，属正常控制流，原样抛出不包装成错误态
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    throw new StorySourceError('network', '网络请求未能完成')
  }

  if (!res.ok) {
    if (res.status === 404) {
      throw new StorySourceError('not-found', '分享不存在或已失效')
    }
    if (res.status === 401 || res.status === 403) {
      throw new StorySourceError('forbidden', '无权访问该分享')
    }
    throw new StorySourceError('http', `服务器返回 ${String(res.status)}`)
  }

  let body: unknown
  try {
    body = await res.json()
  } catch {
    throw new StorySourceError('invalid', '响应不是合法的 JSON')
  }
  if (typeof body !== 'object' || body === null) {
    throw new StorySourceError('invalid', '响应不是对象')
  }

  const envelope = body as ApiEnvelope
  if (envelope.code !== 0) {
    throw new StorySourceError(
      'http',
      typeof envelope.message === 'string' && envelope.message !== ''
        ? envelope.message
        : `平台返回错误码 ${String(envelope.code)}`,
    )
  }

  try {
    assertStoryDocument(envelope.data)
  } catch (err) {
    throw new StorySourceError(
      'invalid',
      err instanceof Error ? err.message : '日志数据结构不合法',
    )
  }
  return envelope.data
}
