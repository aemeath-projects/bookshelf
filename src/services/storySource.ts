/**
 * 本地 `.story` 文件的读取层。
 *
 * 远程日志已改走平台公开 JSON API（见 `storyApi.ts`）；本层只保留「用户手动选择
 * 本地文件」这一故障期的备用阅读入口，不再认识对象存储。
 */

/** 取字节 / 取文档失败的原因，供 UI 分派到不同文案。 */
export type StorySourceErrorKind =
  /** 端点未配置 */
  | 'no-endpoint'
  /** 目标不存在（404） */
  | 'not-found'
  /** 无权访问（401/403） */
  | 'forbidden'
  /** 其它非 2xx 响应或平台信封错误码 */
  | 'http'
  /**
   * 请求未能完成。
   *
   * fetch 对「网络不可用」与「被 CORS 拦截」抛出的是同一种不可区分的 TypeError，
   * 浏览器刻意不透露细节以防跨源探测，因此两者只能合并成一类并在文案中同时提示。
   */
  | 'network'
  /** 响应不是合法 JSON，或不符合 StoryDocument 合同 */
  | 'invalid'
  /** 读取本地文件失败 */
  | 'read-failed'

export class StorySourceError extends Error {
  constructor(
    readonly kind: StorySourceErrorKind,
    message: string,
  ) {
    super(message)
    this.name = 'StorySourceError'
  }
}

/**
 * 读取本地选择的文件。
 *
 * @throws {StorySourceError}
 */
export async function readLocalFile(file: File): Promise<Uint8Array> {
  try {
    return new Uint8Array(await file.arrayBuffer())
  } catch {
    throw new StorySourceError('read-failed', `无法读取文件：${file.name}`)
  }
}
