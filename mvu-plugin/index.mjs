import { market, marketSeed } from './market.mjs'
import { createTimelineStore, resolveActiveTurn } from './timeline-store.mjs'
import {
  createLinweiMvuController,
  LINWEI_MVU_FOREGROUND_HIDDEN,
  resolveLinweiWorldbookGate,
} from './controller.mjs'
import { readTurnStatData, readGameTimeInfo } from './timeline-store.mjs'
import { registerLinweiPhoneModule } from './phone.mjs'
import { registerLinweiAppointmentsModule } from './appointments.mjs'

import { economyAction, prepareEconomy, inventoryText, inventoryStoryRules, inventoryArrivalContext, tradeReceiptPaths } from './economy.mjs'

export const name = 'linwei-mvu-controller'
export const inject = ['tavern']

export function apply(ctx) {
  ctx.tavern.registerPlayerAction?.({ name: economyAction, receiptPaths: tradeReceiptPaths, async prepare(input) {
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
  ctx.tavern.turnSection?.({
    name:'linwei-items', position:'after',
    async text({gameId,turn,storyTurn}) {
      const active = resolveActiveTurn({turn,storyTurn})
      if (active < 2) return ''
      // 到货只读当前分支上一轮，缺失时避免用更早的订单重建事件。
      const previous = await ctx.tavern.getTurn({ gameId, turn: active - 1 })
      const stat = previous?.variables?.stat_data
      const items = inventoryText(stat?.经济)
      return items ? '【本轮开始物品，只读】' + items +
        '。' + inventoryStoryRules + '订单、商品和余额是私人信息，林微只知道陈言主动告诉她或当面展示的内容。未经陈言主动表示，不替他拆用、消耗或送出。玩家明确消耗或当面转交已持有物品时，正文写清名称、实际数量与是否收下。' +
        inventoryArrivalContext(stat, active - 1, readGameTimeInfo(stat).gameTime) : ''
    },
  })
  // 当前时间是 codeOnly，结算模型看不到起点，跨夜耗时需单独给出基准。
  ctx.tavern.settlementSection?.({
    name: 'linwei-clock',
    async text({ gameId, turn }) {
      if (turn < 2) return ''
      const stat = await readTurnStatData(ctx.tavern, gameId, turn - 1)
      if (!stat?.时空?.当前时间) return ''
      const { gameTime } = readGameTimeInfo(stat)
      const cafe = !stat.关系?.当前阶段任务?.咖啡馆偶遇或约会 && Object.hasOwn(stat.时空, '咖啡馆交流')
        ? '若本轮陈言和林微在咖啡馆内确实当面交流，即使途中相遇又离开，必须 set /时空/咖啡馆交流 为正文中能证明交流的连续原文短句（4字以上，不含引号）。仅经过、单方看见、微信、回忆、计划不填。' : ''
      const items = inventoryText(stat.经济)
      const changes = items ? items + '。逐件核对本轮玩家输入和正文。先看陈言已消耗什么，再看林微当面收下什么，同轮可同时发生。玩家明确吃完、喝完且正文呈现结果（如空杯）也算消耗。必须合并为一次 set /物品去向，格式：消耗|商品全名|数量数字|正文证据；收下|商品全名|数量数字|正文证据。证据逐字摘录正文动作或结果，至少2字。仅填发生的项，勿算库存。拒绝、犹豫、借用、计划、历史、远程或未回应不填。' : ''
      return `${changes}${cafe}本轮起点为${gameTime}。以正文结束时刻减去此起点填写本轮经过分钟，跨午夜加 1440 分钟。尚未发生的将来时间不计入。`
    },
  })
  registerLinweiPhoneModule(ctx)
  registerLinweiAppointmentsModule(ctx)
}
