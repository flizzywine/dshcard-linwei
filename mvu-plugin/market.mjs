// 每层在相邻时间节点间插值。独立哈希直接寻址，不依赖上一次报价。
const coins = [
  // 名称、基准分、长周期、日内、短线、噪声
  ['浅湾', 12000, .08, .02, .004, .001],
  ['青轨', 4820, .43, .06, .015, .003],
  ['灯屿', 2130, .18, .24, .04, .008],
  ['暮潮', 928, .32, .12, .19, .015],
  ['跳糖', 380, .50, .36, .26, .08],
]
function noise(key, n) {
  let x = key ^ Math.imul(n, 0x9e3779b1)
  x = Math.imul(x ^ x >>> 16, 0x7feb352d)
  x = Math.imul(x ^ x >>> 15, 0x846ca68b)
  return (x ^ x >>> 16) / 2147483648
}
function priceAt(seed, id, minute) {
  const coin = coins[id]
  let log = 0
  for (const [i, period] of [5760, 480, 35, 2].entries()) {
    const key = noise(seed, id * 4 + i) * 2147483648
    const n = Math.floor(minute / period)
    const f = minute / period - n
    log += coin[i + 2] * (noise(key, n) * (1 - f) + noise(key, n + 1) * f)
  }
  return Math.round(coin[1] * Math.exp(log))
}
export function market(stat, seed, history = false) {
  const [h,m] = stat.时空.当前时间.split(':').map(Number)
  const midnight = stat.时空.累计天数 * 1440
  const now = midnight + h * 60 + m
  return coins.map(([name], id) => {
    const price = time => priceAt(seed, id, time)
    const series = history ? [1440, 10080, 43200].map(span =>
      Array.from({ length: 121 }, (_, i) => price(now - (120 - i) * span / 120))) : []
    return { name, price: price(now), open: price(midnight), series }
  })
}

// 宿主分叉会复制 game data。与手机共用同一份缓存，避免互相覆盖。
export async function marketSeed(store, gameId) {
  const data = await store.readGameData(gameId)
  if (!Number.isInteger(data.marketSeed)) {
    let key = 2166136261
    for (const ch of gameId) key = Math.imul(key ^ ch.charCodeAt(0), 16777619)
    data.marketSeed = key
    await store.flushGameData(gameId)
  }
  return data.marketSeed
}
