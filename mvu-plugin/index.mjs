import { createLinweiMvuController, LINWEI_MVU_FOREGROUND_HIDDEN } from './controller.mjs'
import { registerLinweiPhoneModule } from './phone.mjs'
import { registerLinweiAppointmentsModule } from './appointments.mjs'
import { registerLinweiContext } from './context.mjs'

export const name = 'linwei-mvu-controller'
export const inject = ['tavern']

export function apply(ctx) {
  ctx.tavern.registerMvuController({
    ...createLinweiMvuController(),
    foregroundHidden: [...LINWEI_MVU_FOREGROUND_HIDDEN],
    hideAllUpdatesFromForeground: true,
    hideDirectoryFromForeground: true,
  })
  registerLinweiContext(ctx, {
    phone: registerLinweiPhoneModule(ctx),
    schedule: registerLinweiAppointmentsModule(ctx),
  })
}
