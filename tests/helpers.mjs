import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { createLinweiMvuController } from '../mvu-plugin/controller.mjs'
import { initialVariables } from '../mvu/card-source.mjs'

export function resolveDshTavernDomainModule(relPath) {
  const candidates = [
    ...(process.env.DSH_TAVERN_ROOT ? [`${process.env.DSH_TAVERN_ROOT}/tavern-plugin/lib/domain/${relPath}`] : []),
    `/Users/cf/Workspace/dsh-tavern/tavern-plugin/lib/domain/${relPath}`,
    `/Users/cf/orca/workspaces/dsh-tavern/feat-mvu-three-tier-phase1/tavern-plugin/lib/domain/${relPath}`,
  ]
  const found = candidates.find(p => existsSync(p))
  assert.ok(found, `dsh-tavern domain module ${relPath} should exist`)
  return found
}

let cachedDomainModules = null

export async function loadDshTavernDomainModules() {
  if (cachedDomainModules) return cachedDomainModules
  const [
    derivedGraph,
    backgroundSettlement,
    classification,
    foregroundVisibility,
    variableDirectory,
    readVars,
    foregroundChanges,
    visibility,
    limitsMod,
  ] = await Promise.all([
    import(pathToFileURL(resolveDshTavernDomainModule('mvu-derived-graph.js')).href),
    import(pathToFileURL(resolveDshTavernDomainModule('mvu-background-settlement.js')).href),
    import(pathToFileURL(resolveDshTavernDomainModule('mvu-classification.js')).href),
    import(pathToFileURL(resolveDshTavernDomainModule('mvu-foreground-visibility.js')).href),
    import(pathToFileURL(resolveDshTavernDomainModule('session-variable-directory.js')).href),
    import(pathToFileURL(resolveDshTavernDomainModule('read-variables.js')).href),
    import(pathToFileURL(resolveDshTavernDomainModule('foreground-variable-changes.js')).href),
    import(pathToFileURL(resolveDshTavernDomainModule('mvu-visibility.js')).href),
    import(pathToFileURL(resolveDshTavernDomainModule('mvu-limits.js')).href),
  ])
  cachedDomainModules = {
    ...derivedGraph,
    ...backgroundSettlement,
    ...classification,
    ...foregroundVisibility,
    ...variableDirectory,
    ...readVars,
    ...foregroundChanges,
    ...visibility,
    ...limitsMod,
  }
  return cachedDomainModules
}

export function makeSeededRandom(seedParts) {
  let counter = 0
  const next = () => {
    const hash = createHash('sha256').update([...seedParts, String(counter++)].join('\u0000')).digest()
    return hash.readUInt32BE(0) / 0x100000000
  }
  next.pick = list => list[Math.floor(next() * list.length)]
  return next
}

export function makeBaseline(overrides = {}) {
  const base = structuredClone(initialVariables)
  const stripMeta = obj => {
    if (!obj || typeof obj !== 'object') return
    if (Array.isArray(obj)) { obj.forEach(stripMeta); return }
    delete obj.$meta
    Object.values(obj).forEach(stripMeta)
  }
  stripMeta(base)
  for (const [k, v] of Object.entries(overrides)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      base[k] = { ...base[k], ...v }
    } else {
      base[k] = v
    }
  }
  return base
}

export function applySet(state, set) {
  const next = structuredClone(state)
  for (const [ptr, value] of Object.entries(set || {})) {
    const segs = ptr.replace(/^\/stat_data\//, '/').split('/').filter(Boolean)
    let cur = next
    for (const seg of segs.slice(0, -1)) cur = cur[seg]
    cur[segs.at(-1)] = structuredClone(value)
  }
  return next
}

export function readPointer(root, ptr) {
  const segs = String(ptr || '').replace(/^\/stat_data\//, '/').split('/').filter(Boolean)
  let cur = root
  for (const seg of segs) {
    if (!cur || typeof cur !== 'object' || !(seg in cur)) return { exists: false, value: undefined }
    cur = cur[seg]
  }
  return { exists: true, value: cur }
}

export function createRunControllerTurn(compileMvuDerivedGraph) {
  return function runControllerTurn({
    baseline,
    llmOperations = [],
    storyText = '',
    turn = 1,
    chatId = 'chat-1',
    branchId = 'main',
  }) {
    const ctrl = createLinweiMvuController()
    const seededRandom = ruleId => makeSeededRandom([chatId, branchId, String(turn), ruleId])
    let state = structuredClone(baseline)

    // Stage 2a: modulate
    const modOut = ctrl.modulate({
      baseline,
      state,
      llmOperations,
      toolOperations: [],
      storyText,
      turn,
      chatId,
      branchId,
      seededRandom,
    })
    const effectiveOps = modOut?.operations || llmOperations
    for (const op of effectiveOps) {
      const segs = op.path.replace(/^\/stat_data\//, '/').split('/').filter(Boolean)
      let cur = state
      for (const seg of segs.slice(0, -1)) cur = cur[seg]
      const last = segs.at(-1)
      if (op.op === 'delta') cur[last] = cur[last] + op.value
      else cur[last] = structuredClone(op.value)
    }
    if (modOut?.codeDeltas && typeof modOut.codeDeltas === 'object') {
      for (const [ptr, delta] of Object.entries(modOut.codeDeltas)) {
        if (typeof delta !== 'number' || !Number.isFinite(delta) || delta === 0) continue
        const segs = ptr.replace(/^\/stat_data\//, '/').split('/').filter(Boolean)
        let cur = state
        for (const seg of segs.slice(0, -1)) cur = cur[seg]
        const last = segs.at(-1)
        cur[last] = cur[last] + delta
      }
    }

    // Stage 2b: tick
    const tickOut = ctrl.tick({
      baseline,
      state,
      llmOperations,
      toolOperations: [],
      appliedOperations: effectiveOps,
      storyText,
      turn,
      chatId,
      branchId,
      seededRandom,
    })
    if (Array.isArray(tickOut?.operations) && tickOut.operations.length) {
      for (const op of tickOut.operations) {
        if (!op || !op.path) continue
        state = applySet(state, { [op.path]: op.value })
      }
    }
    state = applySet(state, tickOut?.set)

    // Stage 3a: declarative derived DAG evaluated in real compiled topological order
    const compiledDag = compileMvuDerivedGraph(ctrl.derived, {
      owner: 'linwei-mvu-controller',
      name: ctrl.name,
      classification: ctrl.classification,
    })
    const deriveSet = {}
    for (const node of compiledDag.evaluators) {
      const evalCtx = {
        get: p => readPointer(state, p).value,
        has: p => readPointer(state, p).exists,
        getPrevious: p => readPointer(baseline, p).value,
        state: structuredClone(state),
        previousState: structuredClone(baseline),
        baseline: structuredClone(baseline),
        turn,
        chatId,
        branchId,
        seededRandom,
        forceBypass: false,
        explicitPaths: [],
      }
      if (typeof node.when === 'function' && !node.when(evalCtx)) continue
      const nextVal = node.compute(evalCtx)
      if (nextVal === undefined) continue
      deriveSet[node.path] = nextVal
      state = applySet(state, { [node.path]: nextVal })
    }

    return {
      state,
      codeDeltas: modOut?.codeDeltas || {},
      tickSet: tickOut?.set || {},
      deriveSet,
      signals: [...(modOut?.signals || []), ...(tickOut?.signals || [])],
      modulated: modOut?.modulated || [],
    }
  }
}
