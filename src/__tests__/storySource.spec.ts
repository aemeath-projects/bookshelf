import { describe, expect, it, vi } from 'vitest'

import { readLocalFile } from '@/services/storySource'

describe('readLocalFile', () => {
  it('返回文件字节', async () => {
    const file = new File([new Uint8Array([7, 8])], 'a.story')
    await expect(readLocalFile(file)).resolves.toEqual(new Uint8Array([7, 8]))
  })

  it('读取失败映射为 read-failed', async () => {
    const file = new File([new Uint8Array([1])], 'a.story')
    vi.spyOn(file, 'arrayBuffer').mockRejectedValue(new Error('io error'))

    await expect(readLocalFile(file)).rejects.toThrowError(
      expect.objectContaining({ kind: 'read-failed' }) as Error,
    )
  })
})
