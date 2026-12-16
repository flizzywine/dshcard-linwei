#!/usr/bin/env node
// 一键构建并热覆盖导入《同居女友（林微）· MVU》至运行中的 dsh-tavern（严禁重启 dsh-tavern）：
//   node scripts/hot-push.mjs [replacePath]
// 默认原位热覆盖 cards/同居女友-林微-MVU.json。
import { existsSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { buildMvuPackage } from '../build-mvu.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '..')
const DEFAULT_REPLACE_PATH = 'cards/同居女友-林微-MVU.json'
const DEFAULT_DSH_HOME = path.join(os.homedir(), '.dsh-tavern')

function serviceOrigin(bindHost, port) {
  const host =
    !bindHost || bindHost === '0.0.0.0' || bindHost === '::' || bindHost === '::0'
      ? '127.0.0.1'
      : bindHost
  const formattedHost = host.includes(':') && !host.startsWith('[') ? `[${host}]` : host
  return `http://${formattedHost}:${port}`
}

function webUrlFromLogChunk(chunk) {
  const matches = String(chunk || '').match(/https?:\/\/[^\s"'<>]+\?[^\s"'<>]*token=[^\s"'<>]+/g)
  if (!matches || matches.length === 0) return ''
  return matches[matches.length - 1]
}

function extractCookies(headers) {
  if (!headers) return []
  if (typeof headers.getSetCookie === 'function') {
    return headers
      .getSetCookie()
      .map(item => String(item || '').split(';')[0].trim())
      .filter(Boolean)
  }
  const raw = typeof headers.get === 'function' ? headers.get('set-cookie') : ''
  if (!raw) return []
  return raw
    .split(/,(?=[^;]+=)/)
    .map(item => String(item || '').split(';')[0].trim())
    .filter(Boolean)
}

export function discoverTavernEndpoint({
  url = process.env.DSH_TAVERN_URL || '',
  token = process.env.DSH_TAVERN_TOKEN || '',
  dshHome = process.env.DSH_TAVERN_HOME || DEFAULT_DSH_HOME,
} = {}) {
  const explicitUrl = String(url || '').trim()
  const explicitToken = String(token || '').trim()
  if (explicitUrl) {
    const parsed = new URL(explicitUrl)
    const foundToken = explicitToken || parsed.searchParams.get('token') || ''
    return { origin: parsed.origin, token: foundToken, pid: null }
  }

  const home = path.resolve(dshHome)
  const pidFile = path.join(home, 'logs', 'tavern.pid.json')
  const logFile = path.join(home, 'logs', 'tavern.log')
  const pocketTokenFile = path.join(home, 'dsh-pocket', 'token')

  if (!existsSync(pidFile)) {
    throw new Error(`未找到运行中的 dsh-tavern 实例（缺少 ${pidFile}）；请确认服务已在运行`)
  }
  const record = JSON.parse(readFileSync(pidFile, 'utf8'))
  if (!Number.isSafeInteger(record?.port) || record.port < 1 || record.port > 65535) {
    throw new Error(`${pidFile} 中缺少有效端口`)
  }
  const origin = serviceOrigin(record.bindHost, record.port)

  let foundToken = explicitToken
  if (!foundToken && existsSync(logFile)) {
    try {
      const logBytes = readFileSync(logFile)
      const offset = Number.isSafeInteger(record.logOffset) && record.logOffset >= 0 ? record.logOffset : 0
      const webUrl = webUrlFromLogChunk(logBytes.subarray(offset).toString('utf8'))
      if (webUrl) {
        const parsed = new URL(webUrl)
        if (parsed.origin === origin) foundToken = parsed.searchParams.get('token') || ''
      }
    } catch {}
  }
  if (!foundToken && existsSync(pocketTokenFile)) {
    try {
      foundToken = readFileSync(pocketTokenFile, 'utf8').trim()
    } catch {}
  }
  return { origin, token: foundToken, pid: record.pid ?? null }
}

async function createTavernClient(endpoint, fetchImpl = fetch) {
  const cookies = new Map()
  const remember = response => {
    for (const pair of extractCookies(response.headers)) {
      const idx = pair.indexOf('=')
      if (idx > 0) cookies.set(pair.slice(0, idx), pair.slice(idx + 1))
    }
  }
  const cookieHeader = () => [...cookies].map(([k, v]) => `${k}=${v}`).join('; ')

  if (endpoint.token) {
    const authUrl = `${endpoint.origin}/?token=${encodeURIComponent(endpoint.token)}`
    const res = await fetchImpl(authUrl, {
      method: 'GET',
      redirect: 'manual',
      headers: { Origin: endpoint.origin },
    })
    remember(res)
    await res.body?.cancel?.()

    if (!cookies.size) {
      const login = await fetchImpl(`${endpoint.origin}/pocket-login`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded', Origin: endpoint.origin },
        body: new URLSearchParams({ token: endpoint.token }),
        redirect: 'manual',
      })
      remember(login)
      await login.body?.cancel?.()
    }
  }

  async function request(route, body, { binary = false } = {}) {
    const target = `${endpoint.origin}/api/dsh-tavern/${route}`
    const headers = {
      Origin: endpoint.origin,
      ...(binary
        ? { 'content-type': 'application/octet-stream', 'content-length': String(body.byteLength) }
        : { 'content-type': 'application/json' }),
      ...(cookies.size ? { cookie: cookieHeader() } : {}),
    }
    const response = await fetchImpl(target, {
      method: 'POST',
      headers,
      body: binary ? body : JSON.stringify(body ?? {}),
      redirect: 'error',
    })
    let result = null
    try {
      result = await response.json()
    } catch {
      throw new Error(`dsh-tavern ${route} 未返回 JSON（HTTP ${response.status}）`)
    }
    if (!response.ok || result?.ok === false) {
      throw new Error(result?.error || `dsh-tavern ${route} 调用失败（HTTP ${response.status}）`)
    }
    return result
  }
  request.script = async url => {
    const target = new URL(url, endpoint.origin)
    if (target.origin !== endpoint.origin || !target.pathname.startsWith('/plugins/')) {
      throw new Error('插件脚本地址异常')
    }
    const response = await fetchImpl(target, {
      headers: { cookie: cookieHeader() }, redirect: 'error', signal: AbortSignal.timeout(15000),
    })
    if (!response.ok) throw new Error(`读取插件脚本失败（HTTP ${response.status}）`)
    return response.text()
  }
  return request
}

// 单独加载与整页首包使用不同的版本 URL。同名插件已注册不代表两个入口都更新了。
export async function verifyClient(request, source) {
  const id = 'linwei-mvu-controller'
  const { graph, settled } = await request('pagePluginGraph', {})
  const entry = graph?.entries?.find(item => item.id === id)
  const batch = graph?.batches?.find(item => item.entries.includes(id))
  if (!settled || !entry?.url || !batch?.url) throw new Error('林微客户端尚未就绪')
  for (const item of [entry, batch]) {
    if (!(await request.script(item.url)).includes(source)) {
      throw new Error(`林微${item === entry ? '单独脚本' : '页面首包'}与本次构建不符（${item.rev}）`)
    }
  }
  return { entry: entry.rev, batch: batch.rev }

}

export async function hotPushCard({
  replacePath = process.env.DSH_CARD_REPLACE_PATH || DEFAULT_REPLACE_PATH,
  dshHome = process.env.DSH_TAVERN_HOME || DEFAULT_DSH_HOME,
} = {}) {
  const startedAt = Date.now()
  const pkgResult = await buildMvuPackage(path.join(repoRoot, '同居女友-林微-MVU.dshcard'))
  const archivePath = pkgResult.target
  const archiveName = path.basename(archivePath)
  const archiveBytes = await readFile(archivePath)

  const endpoint = discoverTavernEndpoint({ dshHome })
  const request = await createTavernClient(endpoint)

  let uploadId = ''
  let committed = false
  try {
    const uploaded = await request('card-upload', archiveBytes, { binary: true })
    uploadId = uploaded.uploadId
    if (!uploadId) throw new Error('card-upload 未返回 uploadId')

    const preview = await request('previewCardUpload', { uploadId, name: archiveName })
    const imported = await request('importCardUpload', {
      uploadId,
      name: archiveName,
      replacePath,
      packDecisions: {},
      previewed: true,
    })
    committed = true

    let revisions
    try {
      revisions = await verifyClient(request, await readFile(path.join(repoRoot, 'mvu-plugin/client.js'), 'utf8'))
    } catch (error) {
      throw new Error(`卡已覆盖，客户端校验失败：${error.message}`)
    }
    const card = imported?.card || {}
    const elapsedMs = Date.now() - startedAt
    const pluginNames = Array.isArray(card.plugins) ? card.plugins.map(p => p.name).filter(Boolean) : []
    console.log(
      [
        `✅ 热覆盖成功（${elapsedMs}ms）`,
        `  目标服务：${endpoint.origin}${endpoint.pid ? ` (pid ${endpoint.pid})` : ''}`,
        `  覆盖路径：${card.path || replacePath}${card.updated ? ' [updated]' : ''}`,
        `  卡名版本：${card.name || preview?.card?.name || archiveName} (${preview?.card?.version || 'latest'})`,
        `  卡内插件：${pluginNames.length ? pluginNames.join('、') : '无'}${card.pluginError ? `（异常：${card.pluginError}）` : '（已启用）'}`,
        `  客户端已校验：单独脚本 ${revisions.entry}，页面首包 ${revisions.batch}`,
        '  已打开的页面请先保存草稿，刷新网页再打开原局。同页新开不会重新加载旧版插件。',
        card.backupPath ? `  自动备份：${card.backupPath}` : null,
      ]
        .filter(Boolean)
        .join('\n'),
    )
    return { endpoint, preview, card, elapsedMs }
  } finally {
    if (uploadId && !committed) {
      await request('discardCardUpload', { uploadId }).catch(() => {})
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const replacePath = process.argv[2] || process.env.DSH_CARD_REPLACE_PATH || DEFAULT_REPLACE_PATH
  try {
    await hotPushCard({ replacePath })
  } catch (err) {
    console.error(
      `❌ 热导入失败：${String(err?.message || err).replace(/([?&]token=)[^\s&]+/g, '$1<redacted>')}`,
    )
    process.exitCode = 1
  }
}
