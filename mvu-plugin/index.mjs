import { createLinweiMvuController, resolveLinweiWorldbookGate } from './controller.mjs'

export const name = 'linwei-mvu-controller'
export const inject = ['tavern']

export function apply(ctx) {
  ctx.tavern.registerMvuController(createLinweiMvuController())
  if (typeof ctx.tavern.registerWorldbookGate === 'function') {
    ctx.tavern.registerWorldbookGate(resolveLinweiWorldbookGate)
  }
}
