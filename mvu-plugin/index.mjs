import {
  createLinweiMvuController,
  LINWEI_MVU_FOREGROUND_HIDDEN,
  resolveLinweiWorldbookGate,
} from './controller.mjs'
import { registerLinweiPhoneModule } from './phone.mjs'
import { registerLinweiAppointmentsModule } from './appointments.mjs'

export const name = 'linwei-mvu-controller'
export const inject = ['tavern']

export function apply(ctx) {
  ctx.tavern.registerMvuController({
    ...createLinweiMvuController(),
    foregroundHidden: [...LINWEI_MVU_FOREGROUND_HIDDEN],
    hideAllUpdatesFromForeground: true,
    hideDirectoryFromForeground: true,
  })
  if (typeof ctx.tavern.registerWorldbookGate === 'function') {
    ctx.tavern.registerWorldbookGate(resolveLinweiWorldbookGate)
  }
  registerLinweiPhoneModule(ctx)
  registerLinweiAppointmentsModule(ctx)
}
