// 《同居女友（林微）》通用时间线与宿主状态读写底座
// 供 phone.mjs 与 appointments.mjs 共用，统一处理：
// - 每局串行锁（withGameLock）
// - storyTurn / turn 逻辑轮次解析与 textVersion 归一化
// - onTimelineChanged({ kind: 'regenerate' }) 保护判断
// - 宿主 getTurnState / getTurn / stat_data / 开场白预设 / gameTime 读取
// - publishState 统一封装

import { createHash } from 'node:crypto'
import { OPENING_PRESET_DEFAULT, detectLinweiOpeningPreset } from './controller.mjs'

export const ARCHIVE_MAX_TURNS = 32
export const ARCHIVE_MAX_STATES = 16
const ARCHIVE_MAX_DIGESTS_PER_TURN = 3

const hostGameDataStores = new WeakMap()

function getHostGameDataStore(tavern) {
  if (!tavern || typeof tavern !== 'object') {
    return { cache: new Map(), loading: new Map(), flushQueue: new Map() }
  }
  let store = hostGameDataStores.get(tavern)
  if (!store) {
    store = { cache: new Map(), loading: new Map(), flushQueue: new Map() }
    hostGameDataStores.set(tavern, store)
  }
  return store
}

export function computeTextDigest(rawText) {
  if (typeof rawText !== 'string' || !rawText) return null
  return createHash('sha256').update(rawText).digest('hex')
}

function computeStateHash(state) {
  try {
    return createHash('sha256').update(JSON.stringify(state ?? null)).digest('hex').slice(0, 16)
  } catch {
    return null
  }
}

export function recordSnapshotInArchive(
  rawArchive,
  {
    turn,
    sourceDigest,
    textVersion = null,
    state,
    at = new Date().toISOString(),
    maxTurns = ARCHIVE_MAX_TURNS,
    maxStates = ARCHIVE_MAX_STATES,
  } = {},
) {
  const normalizedTurn = Math.floor(Number(turn) || 0)
  if (normalizedTurn < 1 || typeof sourceDigest !== 'string' || !sourceDigest || !state || typeof state !== 'object') {
    return rawArchive && typeof rawArchive === 'object' ? rawArchive : null
  }
  const stateHash = computeStateHash(state)
  if (!stateHash) {
    return rawArchive && typeof rawArchive === 'object' ? rawArchive : null
  }

  const prevTurns = Array.isArray(rawArchive?.turns) ? rawArchive.turns : []
  const prevStates = rawArchive?.states && typeof rawArchive.states === 'object' ? rawArchive.states : {}

  // 去重同 (turn, sourceDigest)，使同轮原地状态变更（如已读/点赞）覆盖旧值
  let turns = prevTurns.filter(
    entry =>
      entry &&
      typeof entry === 'object' &&
      Number(entry.turn) >= 1 &&
      typeof entry.sourceDigest === 'string' &&
      entry.sourceDigest &&
      typeof entry.stateHash === 'string' &&
      entry.stateHash &&
      !(Number(entry.turn) === normalizedTurn && entry.sourceDigest === sourceDigest),
  )

  // 同一轮次最多保留最近 ARCHIVE_MAX_DIGESTS_PER_TURN 个不同分支/重生成版本
  const sameTurnEntries = turns.filter(entry => Number(entry.turn) === normalizedTurn)
  if (sameTurnEntries.length >= ARCHIVE_MAX_DIGESTS_PER_TURN) {
    const dropCount = sameTurnEntries.length - (ARCHIVE_MAX_DIGESTS_PER_TURN - 1)
    const toDrop = new Set(sameTurnEntries.slice(0, dropCount))
    turns = turns.filter(entry => !toDrop.has(entry))
  }

  const normalizedVer = normalizeTextVersion(textVersion)
  turns.push({
    turn: normalizedTurn,
    sourceDigest,
    ...(normalizedVer ? { textVersion: normalizedVer } : {}),
    stateHash,
    at: String(at || new Date().toISOString()),
  })

  if (turns.length > maxTurns) {
    turns = turns.slice(turns.length - maxTurns)
  }

  const states = { ...prevStates, [stateHash]: state }
  const gcStates = () => {
    const used = new Set(turns.map(entry => entry.stateHash))
    for (const key of Object.keys(states)) {
      if (!used.has(key)) delete states[key]
    }
  }
  gcStates()

  // 控制去重后的 distinct state 数量上限，优先淘汰最早的轮次记录
  while (Object.keys(states).length > maxStates && turns.length > 1) {
    turns.shift()
    gcStates()
  }

  return { version: 1, turns, states }
}

export async function findSnapshotInArchive(
  archive,
  { maxTurn, minTurnExclusive = 0, readSourceDigest } = {},
) {
  const upper = Math.floor(Number(maxTurn) || 0)
  const lower = Math.floor(Number(minTurnExclusive) || 0)
  if (
    upper < 1 ||
    !archive ||
    typeof archive !== 'object' ||
    !Array.isArray(archive.turns) ||
    !archive.states ||
    typeof archive.states !== 'object' ||
    typeof readSourceDigest !== 'function'
  ) {
    return null
  }

  const candidates = archive.turns
    .filter(
      entry =>
        entry &&
        typeof entry === 'object' &&
        Number(entry.turn) > lower &&
        Number(entry.turn) <= upper &&
        typeof entry.sourceDigest === 'string' &&
        entry.sourceDigest &&
        Boolean(archive.states[entry.stateHash]),
    )
    .sort((a, b) => {
      const turnDiff = Number(b.turn) - Number(a.turn)
      if (turnDiff !== 0) return turnDiff
      return String(b.at || '').localeCompare(String(a.at || ''))
    })

  if (!candidates.length) return null

  const digestCache = new Map()
  for (const entry of candidates) {
    const t = Math.floor(Number(entry.turn))
    let currentDigest
    if (digestCache.has(t)) {
      currentDigest = digestCache.get(t)
    } else {
      currentDigest = await readSourceDigest(t)
      digestCache.set(t, currentDigest)
    }
    if (currentDigest && currentDigest === entry.sourceDigest) {
      return {
        turn: t,
        sourceDigest: entry.sourceDigest,
        textVersion: normalizeTextVersion(entry.textVersion),
        state: archive.states[entry.stateHash],
      }
    }
  }
  return null
}

export function normalizeTextVersion(version) {
  return typeof version === 'string' && version ? version : null
}

export function normalizeClockTime(rawTime) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(rawTime ?? '').trim())
  if (!match) return null
  const hh = Number(match[1])
  const mm = Number(match[2])
  if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return null
  }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

export function extractStatDataRoot(variablesOrStatData) {
  if (
    variablesOrStatData &&
    typeof variablesOrStatData === 'object' &&
    variablesOrStatData.stat_data &&
    typeof variablesOrStatData.stat_data === 'object'
  ) {
    return variablesOrStatData.stat_data
  }
  return variablesOrStatData && typeof variablesOrStatData === 'object' ? variablesOrStatData : {}
}

export function readGameTimeInfo(variablesOrStatData) {
  const root = extractStatDataRoot(variablesOrStatData)
  const day = Math.max(1, Math.floor(Number(root?.时空?.累计天数) || 1))
  const clock = normalizeClockTime(root?.时空?.当前时间) || '12:00'
  const weekday = String(root?.时空?.星期 || '周一')
  return {
    day,
    clock,
    weekday,
    gameTime: `第${day}天 ${clock}`,
  }
}

function resolveLogicalTurn({ storyTurn, turn } = {}) {
  if (Number(storyTurn) > 0) return Math.floor(Number(storyTurn))
  if (Number(turn) > 0) return Math.floor(Number(turn))
  return 0
}

export function resolveActiveTurn({ storyTurn, turn, headTurn = 0 } = {}) {
  const logicalTurn = resolveLogicalTurn({ storyTurn, turn })
  return logicalTurn > 0 ? logicalTurn : Math.max(1, Math.floor(Number(headTurn) || 0))
}

export function resolveToolGameId(args, execCtx) {
  return String(
    execCtx?.agent?.session?.id ||
      execCtx?.session?.id ||
      execCtx?.gameId ||
      args?.gameId ||
      '',
  ).trim()
}

export function isPendingMatchingRegenerate(payload, head, pending) {
  if (payload?.kind !== 'regenerate' || !pending) return false
  const eventTurn = Number(payload?.turn) > 0 ? Math.floor(Number(payload.turn)) : 0
  return (
    (!eventTurn || pending.targetTurn === eventTurn) &&
    (!head?.turn || pending.targetTurn === head.turn || head.generating || head.settling || !head.settled)
  )
}

function createGameLock() {
  const gameLocks = new Map()
  return function withGameLock(gameId, fn) {
    if (!gameId) return Promise.resolve().then(fn)
    const prev = gameLocks.get(gameId) || Promise.resolve()
    const run = prev.catch(() => {}).then(fn)
    const tracked = run.catch(() => {}).finally(() => {
      if (gameLocks.get(gameId) === tracked) gameLocks.delete(gameId)
    })
    gameLocks.set(gameId, tracked)
    return run
  }
}

export async function readTurnHead(tavern, gameId) {
  try {
    if (typeof tavern?.getTurnState === 'function') {
      const live = await tavern.getTurnState({ gameId })
      if (live) {
        return {
          turn: Math.max(0, Math.floor(Number(live.turn) || 0)),
          textVersion: live.textVersion ?? null,
          generating: live.generating === true,
          settling: live.settling === true,
          settled: live.settled === true,
        }
      }
    }
  } catch {}
  return { turn: 0, textVersion: null, generating: false, settling: false, settled: false }
}

export async function readTurnStatData(tavern, gameId, turnHint = 0, headHint = null) {
  const head = turnHint > 0 ? null : headHint || (await readTurnHead(tavern, gameId))
  const turn = turnHint > 0 ? turnHint : head.turn
  if (turn > 0 && typeof tavern?.getTurn === 'function') {
    const candidates = [turn]
    if (turn > 1) candidates.push(turn - 1)
    if (turn > 2) candidates.push(turn - 2)
    for (const t of candidates) {
      try {
        const snap = await tavern.getTurn({ gameId, turn: t })
        if (snap?.variables?.stat_data && typeof snap.variables.stat_data === 'object') {
          return snap.variables.stat_data
        }
      } catch {}
    }
  }
  return null
}

async function readOpeningTurnSafe(tavern, gameId) {
  if (!gameId || typeof tavern?.getTurn !== 'function') return null
  try {
    const first = await tavern.getTurn({ gameId, turn: 1 })
    if (first && typeof first === 'object') return first
  } catch {}
  return null
}

export async function resolveOpeningPreset(tavern, gameId) {
  const openingTurn = await readOpeningTurnSafe(tavern, gameId)
  if (!openingTurn) return OPENING_PRESET_DEFAULT
  return detectLinweiOpeningPreset({
    openingId: openingTurn.openingId,
    greetingIndex: openingTurn.greetingIndex,
    swipeId: openingTurn.swipeId,
    text: openingTurn.text,
    rawText: openingTurn.rawText,
    statData: openingTurn.variables?.stat_data || null,
  })
}

export async function readTurnTextVersion(tavern, gameId, turn) {
  if (turn < 1 || typeof tavern?.getTurn !== 'function') return null
  try {
    const snap = await tavern.getTurn({ gameId, turn })
    return normalizeTextVersion(snap?.textVersion)
  } catch {}
  return null
}

export async function readTurnSourceDigest(tavern, gameId, turn) {
  if (turn < 1 || typeof tavern?.getTurn !== 'function') return null
  try {
    const snap = await tavern.getTurn({ gameId, turn })
    const raw =
      typeof snap?.rawText === 'string' && snap.rawText
        ? snap.rawText
        : typeof snap?.text === 'string' && snap.text
          ? snap.text
          : ''
    return computeTextDigest(raw)
  } catch {}
  return null
}

async function publishPluginState(tavern, { gameId, channel, reason = 'update', turn = null, data = {} } = {}) {
  if (typeof tavern?.publishState !== 'function') return
  try {
    await tavern.publishState({
      gameId,
      name: channel,
      data: {
        reason,
        ...(Number.isSafeInteger(turn) ? { turn } : {}),
        at: new Date().toISOString(),
        ...data,
      },
    })
  } catch {}
}

export function createTimelineStore(tavern) {
  const withGameLock = createGameLock()
  const gameDataStore = getHostGameDataStore(tavern)

  async function readGameData(gameId) {
    if (!gameId) return {}
    const hit = gameDataStore.cache.get(gameId)
    if (hit) return hit
    const inflight = gameDataStore.loading.get(gameId)
    if (inflight) return inflight
    const promise = (async () => {
      let loaded = null
      try {
        if (typeof tavern?.readGameData === 'function') {
          loaded = await tavern.readGameData({ gameId })
        }
      } catch {
        loaded = null
      }
      const value = loaded && typeof loaded === 'object' ? { ...loaded } : {}
      gameDataStore.cache.set(gameId, value)
      return value
    })().finally(() => {
      gameDataStore.loading.delete(gameId)
    })
    gameDataStore.loading.set(gameId, promise)
    return promise
  }

  async function flushGameData(gameId) {
    if (!gameId) return
    const value = gameDataStore.cache.get(gameId)
    if (!value || typeof tavern?.saveGameData !== 'function') return
    const prev = gameDataStore.flushQueue.get(gameId) || Promise.resolve()
    const next = prev.then(() => tavern.saveGameData({ gameId, data: value })).catch(() => {})
    gameDataStore.flushQueue.set(gameId, next)
    return next
  }

  function evictGameData(gameId) {
    if (!gameId) return
    gameDataStore.cache.delete(gameId)
  }

  return {
    withGameLock,
    readGameData,
    flushGameData,
    evictGameData,
    readTurnHead: gameId => readTurnHead(tavern, gameId),
    readTurnStatData: (gameId, turnHint = 0, headHint = null) =>
      readTurnStatData(tavern, gameId, turnHint, headHint),
    resolveOpeningPreset: gameId => resolveOpeningPreset(tavern, gameId),
    readTurnTextVersion: (gameId, turn) => readTurnTextVersion(tavern, gameId, turn),
    readTurnSourceDigest: (gameId, turn) => readTurnSourceDigest(tavern, gameId, turn),
    publishState: ({ gameId, channel, reason = 'update', turn = null, data = {} }) =>
      publishPluginState(tavern, { gameId, channel, reason, turn, data }),
  }
}
