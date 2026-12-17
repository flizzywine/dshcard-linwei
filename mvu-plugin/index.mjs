import { market, marketSeed } from './market.mjs'
import { createTimelineStore } from './timeline-store.mjs'
import {
  createLinweiMvuController,
  LINWEI_MVU_FOREGROUND_HIDDEN,
  resolveLinweiWorldbookGate,
} from './controller.mjs'
import { readTurnStatData, readGameTimeInfo } from './timeline-store.mjs'
import { registerLinweiPhoneModule } from './phone.mjs'
import { registerLinweiAppointmentsModule } from './appointments.mjs'

import { economyAction, prepareEconomy } from './economy.mjs'

export const name = 'linwei-mvu-controller'
export const inject = ['tavern']

export function apply(ctx) {
  ctx.tavern.registerPlayerAction?.({ name: economyAction, async prepare(input) {
    if (input.payload.kind !== 'trade') return prepareEconomy(input)
    const seed = await marketSeed(createTimelineStore(ctx.tavern), input.gameId)
    return prepareEconomy({ ...input, quotes: market(input.state.variables.stat_data, seed) })
  } })
  ctx.tavern.registerMvuController({
    ...createLinweiMvuController(),
    foregroundHidden: [...LINWEI_MVU_FOREGROUND_HIDDEN],
    hideAllUpdatesFromForeground: true,
    hideDirectoryFromForeground: true,
  })
  if (typeof ctx.tavern.registerWorldbookGate === 'function') {
    ctx.tavern.registerWorldbookGate(resolveLinweiWorldbookGate)
  }
  // 当前时间是 codeOnly，结算模型看不到起点，跨夜耗时需单独给出基准。
  ctx.tavern.settlementSection?.({
    name: 'linwei-clock',
    async text({ gameId, turn }) {
      if (turn < 2) return ''
      const stat = await readTurnStatData(ctx.tavern, gameId, turn - 1)
      if (!stat?.时空?.当前时间) return ''
      const { gameTime } = readGameTimeInfo(stat)
      return `本轮起点为${gameTime}。以正文结束时刻减去此起点填写本轮经过分钟，跨午夜加 1440 分钟。尚未发生的将来时间不计入。`
    },
  })
  registerLinweiPhoneModule(ctx)
  registerLinweiAppointmentsModule(ctx)
}
