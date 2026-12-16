// 《同居女友（林微）》通用时间线与宿主状态读写底座
// 供 phone.mjs 与 appointments.mjs 共用，统一处理：
// - 每局串行锁（withGameLock）
// - storyTurn / turn 逻辑轮次解析与 textVersion 归一化
// - onTimelineChanged({ kind: 'regenerate' }) 保护判断
// - 宿主 getTurnState / getTurn / stat_data / 开场白预设 / gameTime 读取
// - publishState 统一封装

import { createHash } from 'node:crypto'
import { OPENING_PRESET_DEFAULT, detectLinweiOpeningPreset } from './controller.mjs'

export function computeTextDigest(rawText) {
  if (typeof rawText !== 'string' || !rawText) return null
  return createHash('sha256').update(rawText).digest('hex')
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

export function resolveLogicalTurn({ storyTurn, turn } = {}) {
  if (Number(storyTurn) > 0) return Math.floor(Number(storyTurn))
  if (Number(turn) > 0) return Math.floor(Number(turn))
  return 0
}

export function resolveActiveTurn({ storyTurn, turn, headTurn = 0 } = {}) {
  const logicalTurn = resolveLogicalTurn({ storyTurn, turn })
  return logicalTurn > 0 ? logicalTurn : Math.max(1, Math.floor(Number(headTurn) || 0))
}

export function isPendingMatchingRegenerate(payload, head, pending) {
  if (payload?.kind !== 'regenerate' || !pending) return false
  const eventTurn = Number(payload?.turn) > 0 ? Math.floor(Number(payload.turn)) : 0
  return (
    (!eventTurn || pending.targetTurn === eventTurn) &&
    (!head?.turn || pending.targetTurn === head.turn || head.generating || head.settling || !head.settled)
  )
}

export function createGameLock() {
  const gameLocks = new Map()
  return function withGameLock(gameId, fn) {
    if (!gameId) return Promise.resolve().then(fn)
    const prev = gameLocks.get(gameId) || Promise.resolve()
    const run = prev.catch(() => {}).then(fn)
    const tracked = run.finally(() => {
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

export async function readOpeningTurnSafe(tavern, gameId) {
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

export async function publishPluginState(tavern, { gameId, channel, reason = 'update', turn = null, data = {} } = {}) {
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
  return {
    withGameLock,
    readTurnHead: gameId => readTurnHead(tavern, gameId),
    readTurnStatData: (gameId, turnHint = 0, headHint = null) =>
      readTurnStatData(tavern, gameId, turnHint, headHint),
    readOpeningTurnSafe: gameId => readOpeningTurnSafe(tavern, gameId),
    resolveOpeningPreset: gameId => resolveOpeningPreset(tavern, gameId),
    readTurnTextVersion: (gameId, turn) => readTurnTextVersion(tavern, gameId, turn),
    readTurnSourceDigest: (gameId, turn) => readTurnSourceDigest(tavern, gameId, turn),
    publishState: ({ gameId, channel, reason = 'update', turn = null, data = {} }) =>
      publishPluginState(tavern, { gameId, channel, reason, turn, data }),
  }
}
