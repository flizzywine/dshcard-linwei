import test from 'node:test'
import assert from 'node:assert/strict'
import { verifyClient } from '../scripts/hot-push.mjs'

test('同名插件已注册时仍检查单独脚本和首包内容', async () => {
  const id = 'linwei-mvu-controller'
  const graph = {
    entries: [{ id, url: 'single', rev: 'a' }],
    batches: [{ entries: [id], url: 'page', rev: 'b' }],
  }
  const request = async () => ({ graph, settled: true })
  const scripts = { single: 'latest', page: 'other\nlatest\n' }
  request.script = async url => scripts[url]
  assert.deepEqual(await verifyClient(request, 'latest'), { entry: 'a', batch: 'b' })
  scripts.page = 'old'
  await assert.rejects(verifyClient(request, 'latest'), /页面首包/)
  scripts.single = 'old'
  await assert.rejects(verifyClient(request, 'latest'), /单独脚本/)
  await assert.rejects(verifyClient(async () => ({ graph, settled: false }), 'latest'), /尚未就绪/)
})
