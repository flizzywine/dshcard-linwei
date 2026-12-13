import { createLinweiMvuController } from './controller.mjs'

export const name = 'linwei-mvu-controller'
export const inject = ['tavern']

export function apply(ctx) {
  ctx.tavern.registerMvuController(createLinweiMvuController())
}
