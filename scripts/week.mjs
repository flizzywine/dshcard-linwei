// 固定输入，逐日沿用同一局的快照，输出实际日程而非单独模拟时间表。
import { draft } from '../mvu-plugin/appointments.mjs'

const gameId = process.argv[2] || 'linwei-week'
const stage = Number(process.argv[3] || 1)
if (![1, 2, 3, 4].includes(stage)) throw new Error('阶段应为 1 至 4')
let state
for (let day = 1; day <= 7; day++) {
  const weekday = '周' + '一二三四五六日'[day - 1]
  state = draft(state, { gameId, stage, weekday, day, clock: '07:00' })
  for (const item of state.items.filter(i => i.day === day)) {
    console.log([weekday, item.period, item.location, item.participants.join('、'), item.title].join('｜'))
  }
}
