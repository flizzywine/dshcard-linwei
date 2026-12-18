// AUTO-GENERATED FILE — DO NOT EDIT DIRECTLY.
// 由 build-mvu.mjs 按顺序拼装自 mvu-plugin/ui/（styles.js, helpers.js, status-tabs.js, phone-wechat.js, phone-moments.js, inline-cards.js, economy.js, entry.js）。
// 《同居女友（林微）· MVU》右侧栏「酒馆状态」两级导航（状态 / 日常 / 经济）
window.__ModuleLoader__.load({
  id: 'linwei-mvu-controller',
  factory: require => {
    const React = require('react')
    const { useState, useEffect, useRef } = React
    const h = React.createElement
    const CLIENT_REVISION = '7d51d1cb6e69'

    // 纯函数。构建时同源嵌入右栏供预览，只有宿主 prepare 的结果能进入 tick。
    const economyAction = 'linwei-economy'
    // 没有经济字段的旧档继续沿用原来的起始资金。
    const legacyWallet = { 余额分: 50000, 今日收入分: 0, 今日完成单数: 0, 累计收入分: 0 }
    const initialWallet = { ...legacyWallet, 余额分: 50_000_000 }
    const tradeBalancePath = '/stat_data/经济/余额分'
    const tradeBookPath = '/stat_data/经济/交易'
    const latestTradePath = tradeBookPath + '/records/0'
    const tradeFields = ['name', 'side', 'price', 'lots', 'delta', 'coin']

    function tradeReceiptPaths({ data }) {
      const receipt = data?.economy
      if (receipt?.kind !== 'trade' || !Number.isInteger(receipt.coin)) return []
      return [tradeBalancePath, ...tradeFields.map(field => latestTradePath + '/' + field),
        tradeBookPath + '/positions/' + receipt.coin + '/lots']
    }

    function parseTradeValue(value) {
      try { return JSON.parse(value) } catch { return null }
    }

    function realizedSaleProfit(delta, costBefore, costAfter) {
      if (![delta, costBefore, costAfter].every(Number.isSafeInteger) || costAfter < 0 || costBefore < costAfter) return null
      const profit = delta - (costBefore - costAfter)
      return Number.isSafeInteger(profit) ? profit : null
    }

    function summarizeTradeReceipt({ changes, playerAction }) {
      const byPath = new Map(changes.filter(change => !change.hidden).map(change => [change.path, change]))
      const coveredPaths = [...byPath.keys()].filter(path => path === tradeBookPath || path.startsWith(tradeBookPath + '/'))
      if (!coveredPaths.some(path => path === tradeBookPath || path.startsWith(tradeBookPath + '/records'))) return null
      const values = playerAction?.name === economyAction ? playerAction.values : null
      const addedBook = parseTradeValue(byPath.get(tradeBookPath)?.after)
      const addedRecord = parseTradeValue(byPath.get(latestTradePath)?.after)
      const trade = values ? Object.fromEntries(tradeFields.map(field => [field, values[latestTradePath + '/' + field]]))
        : addedBook?.records?.[0] || addedRecord
      if (!trade || typeof trade.name !== 'string' || !trade.name || !['buy','sell'].includes(trade.side) ||
        ![trade.price, trade.lots, trade.delta].every(Number.isSafeInteger)) return null

      const selling = trade.side === 'sell'
      const money = cents => yuan(cents).replace('¥', '') + ' 元'
      const lines = [(selling ? '卖出' : '买入') + trade.name + ' ' + units(trade.lots) + ' 股',
        '每股 ' + money(trade.price), (selling ? '到账 ' : '实付 ') + money(Math.abs(trade.delta))]
      const balance = byPath.get(tradeBalancePath)
      const balanceAfter = values?.[tradeBalancePath] ?? parseTradeValue(balance?.after)
      if (Number.isSafeInteger(balanceAfter) && balance) {
        lines.push('余额 ' + money(balanceAfter))
        coveredPaths.push(tradeBalancePath)
      }

      const positionPath = Number.isInteger(trade.coin) ? tradeBookPath + '/positions/' + trade.coin
        : Object.keys(values || {}).find(path => path.startsWith(tradeBookPath + '/positions/') && path.endsWith('/lots'))?.slice(0, -5)
      const remaining = values?.[positionPath + '/lots'] ?? parseTradeValue(byPath.get(positionPath + '/lots')?.after)
        ?? addedBook?.positions?.[trade.coin]?.lots
      if (Number.isSafeInteger(remaining)) lines.push(remaining ? '持仓 ' + units(remaining) + ' 股' : '已清仓')
      const cost = byPath.get(positionPath + '/cost')
      const profit = selling ? realizedSaleProfit(trade.delta, parseTradeValue(cost?.before), parseTradeValue(cost?.after)) : null
      if (profit !== null) lines.push('本次盈亏 ' + money(profit))
      return { text: lines.join(' · '), coveredPaths }
    }
    function summarizeInventoryReceipt({ changes }) {
      const path = '/stat_data/经济/物品'
      const feedbackPath = path + '/feedback'
      const entries = changes.filter(change => !change.hidden && change.after &&
        (change.path === feedbackPath || change.path.startsWith(feedbackPath + '/')))
      if (entries.length) {
        const lines = entries.flatMap(change => change.path === feedbackPath ? parseTradeValue(change.after) || [] : [change.after])
        return lines.length ? { text: lines.join(' · '), coveredPaths: entries.map(change => change.path) } : null
      }
      const root = changes.find(change => !change.hidden && (change.path === path || change.path === '/stat_data/经济'))
      if (!root) return null
      const value = parseTradeValue(root.after)
      const feedback = (root.path === path ? value : value?.物品)?.feedback
      return feedback?.length ? { text: feedback.join(' · '), coveredPaths: [root.path] } : null
    }
    const products = [
      ['奶茶', 1800], ['草莓蛋糕', 6800], ['玫瑰花束', 9900], ['巧克力礼盒', 12800],
      ['专业画笔套装', 25800], ['香水', 39900], ['连衣裙', 59900], ['银质项链', 89900],
      ['数位板', 249900], ['新款手机', 599900],
    ]
    const yuan = cents => (cents < 0 ? '−¥' : '¥') + (Math.abs(cents) / 100).toFixed(2)
      .replace(/\B(?=(\d{3})+\.)/g, ',').replace(/\.00$/, '')
    const merchants = ['阿福面馆', '茶里巷', '稻香便当', '街角咖啡馆', '禾木烧腊', '麦香烘焙', '青柚果坊']
    const destinations = ['梧桐里北门', '云庭公寓', '市立美术馆', '创意园东门', '青禾大厦', '江畔花园', '滨河书店', '星光广场']
    function startMinute(stat) {
      const [hour, minute] = stat.时空.当前时间.split(':').map(Number)
      return hour * 60 + minute
    }
    function deliveryBatch(stat, hours = 0) {
      const start = startMinute(stat)
      const seed = stat.时空.累计天数 * 1440 + start
      let elapsed = 0
      return Array.from({ length: hours ? hours * 3 : 3 }, (_, id) => {
        const n = seed + id * 37
        const km10 = 8 + n * 17 % 39
        const minutes = hours ? 20 : 10 + Math.round(km10 / 3)
        const minute = (start + (hours ? elapsed : 0)) % 1440
        const peak = (minute >= 660 && minute < 840) || (minute >= 1020 && minute < 1200)
        elapsed += minutes
        return {
          id, merchant: merchants[n % merchants.length], destination: destinations[n % destinations.length],
          km10, minutes, peak, cents: 400 + km10 * 15 + (peak ? 300 : 0),
        }
      })
    }

    function walletAfter(stat, receipt, nextDay) {
      const wallet = { ...(stat.经济 || legacyWallet) }
      if (nextDay !== stat.时空.累计天数) {
        wallet.今日收入分 = 0
        wallet.今日完成单数 = 0
      }
      if (receipt) {
        wallet.余额分 += receipt.delta
        if (receipt.trade) {
          const { trade, position, coin, start, delta } = receipt
          const book = wallet.交易 || {}
          wallet.交易 = {
            day: trade.day, start, flow: safe((book.flow || 0) + delta),
            positions: { ...book.positions, [coin]: position },
            records: [trade, ...(book.records || [])].slice(0, 50),
          }
        }
        let minute = startMinute(stat)
        for (const order of receipt.orders) {
          minute += order.minutes
          wallet.累计收入分 += order.cents
          if (stat.时空.累计天数 + Math.floor(minute / 1440) === nextDay) {
            wallet.今日收入分 += order.cents
            wallet.今日完成单数++
          }
        }
      }
      return wallet
    }

    function quoteEconomy(stat, draft) {
      const { kind, hours, ids, quantities } = draft
      let orders = [], items = [], delta = 0
      if (kind === 'shop') {
        if (!Array.isArray(quantities) || quantities.length !== products.length ||
            !products.every((_, i) => Number.isInteger(quantities[i]) && quantities[i] >= 0 && quantities[i] <= 99))
          throw Error('商品数量无效')
        items = products.map(([name, cents], i) => ({ name, cents, count: quantities[i] })).filter(item => item.count)
        for (const item of items) delta -= item.cents * item.count
      } else if (kind === 'delivery') {
        if (![0, 1, 2, 4].includes(hours) || !Array.isArray(ids) || ids.length > 3 ||
            (hours && ids.length) || new Set(ids).size !== ids.length ||
            !ids.every(id => [0, 1, 2].includes(id))) throw Error('订单选择无效')
        orders = deliveryBatch(stat, hours).filter(order => hours || ids.includes(order.id))
        for (const order of orders) delta += order.cents
      } else throw Error('未知操作')
      const minutes = orders.reduce((sum, order) => sum + order.minutes, 0)
      const balance = (stat.经济 || legacyWallet).余额分 + delta
      const end = startMinute(stat) + minutes
      const endTime = [Math.floor(end / 60) % 24, end % 60].map(n => String(n).padStart(2, '0')).join(':')
      const endDay = stat.时空.累计天数 + Math.floor(end / 1440)
      const shipments = items.map(({ name, count }) => ({ name, count, dueDay: stat.时空.累计天数 + 1 }))
      return { kind, orders, items, minutes, delta, balance, endTime, endDay, ...(items.length ? {shipments} : {}), destination: orders.at(-1)?.destination || '' }
    }

    function prepareEconomy({ payload, state, quotes }) {
      const stat = state.variables?.stat_data
      if (!stat?.时空 || payload.turn !== state.turn || (payload.textVersion || null) !== (state.textVersion || null)
          || payload.clock !== stat.时空.当前时间 || payload.day !== stat.时空.累计天数
          || payload.balance !== (stat.经济 || legacyWallet).余额分) throw Error('状态已变化，请刷新后重新选择')
      if (payload.kind === 'gift') {
        const receipt = giftQuote(stat, payload)
        const text = '我当面把' + receipt.gift.name + '×' + receipt.gift.count + '递给林微，想送给她。' +
          (payload.note.trim() ? '我说：' + JSON.stringify(payload.note.trim()) : '')
        return { text, data:{ economy:receipt }, prompt:'【当面赠送尝试】' + text +
          '该物品单价' + yuan(products[payload.product][1]) + '，林微不自动知道，不编价格。只写林微当场真实反应，她可以收下、拒绝或犹豫。写清物品、实际收下多少或未收，不代玩家决定。' }
      }
      if (payload.kind === 'trade') {
        const fields = ['kind', 'coin', 'side', 'lots', 'price', 'clearDust', 'turn', 'textVersion', 'day', 'clock', 'balance']
        if (Object.keys(payload).some(key => !fields.includes(key))) throw Error('交易参数无效')
        const receipt = quoteTrade(stat, payload, quotes)
        const { trade, delta, balance } = receipt
        const buy = trade.side === 'buy'
        const direction = buy ? '买入' : '卖出'
        const text = '我以每股' + yuan(trade.price) + direction + units(trade.lots) + '股' + trade.name + '。'
        const profile = quotes[receipt.coin].profile
        const remaining = units(receipt.position.lots)
        const profit = buy ? null : realizedSaleProfit(delta, stat.经济?.交易?.positions?.[trade.coin]?.cost, receipt.position.cost)
        const prompt = [
          '【股票已成交，只读】' + direction + ' ' + trade.name,
          '成交股数 ' + units(trade.lots) + ' 股，每股成交价 ' + yuan(trade.price) + '。',
          (buy ? '实付 ' : '到账 ') + yuan(Math.abs(delta)) + '，账户现金 ' + yuan(balance - delta) + ' → ' + yuan(balance) + '。',
          '成交后持有 ' + remaining + ' 股' + (receipt.position.lots ? '。' : '，已清仓。'),
          profit !== null && '本次卖出已实现' + (profit < 0 ? '亏损 ' : '收益 ') + yuan(Math.abs(profit)) + '。',
          '第' + trade.day + '天 ' + trade.clock + '即时成交，交易本身不耗时。持有时长未提供。',
          '市场全天交易，本单手续费为零。',
          profile && '公司业务 ' + profile.split(' · ')[0] + '。',
          '若玩家只提交交易单，在成交时刻简短写出结果即可收笔，勿补写等待、对话、额外行动或时间流逝。若玩家同时说话或行动，按眼前场景正常承接，经过的时间只来自这些内容。角色只回应自己看见或获知的事。需要写数字时沿用上面的股数、金额、盈亏和成交时刻，部分资金买入不要写成全仓。行情和账目由程序处理。',
        ].filter(Boolean).join('\n')
        return { text, data: { economy: receipt }, prompt }
      }
      const receipt = quoteEconomy(stat, payload)
      const { orders, items, minutes, delta, balance, endTime, endDay, destination } = receipt
      if (!delta || !Number.isSafeInteger(balance)) throw Error('请先选择订单或商品')
      if (balance < 0) throw Error('余额不足')
      const list = items.map(i => i.name + '×' + i.count).join('、')
      const routes = orders.map(i => i.merchant + '→' + i.destination + ' ' + yuan(i.cents)).join('、')
      const text = orders.length
        ? '我接了外卖单，骑车配送，' + (payload.hours ? '连续跑' + payload.hours + '小时' : '把接到的' + orders.length + '单送完') + '，最后一单送到' + destination + '。'
        : '我在网上下单买了' + list + '，确认付款。'
      const detail = orders.length
        ? routes + '。共完成' + orders.length + '单，收入' + yuan(delta) + '，耗时' + minutes + '分钟。写到第' + endDay + '天' + endTime + '在' + destination + '送完即止，不再推进时间。'
        : items.map(i => i.name + ' ' + yuan(i.cents) + '×' + i.count).join('、') + '。实付' + yuan(-delta) +
          '，订单待收货，' + arrivalLabel(receipt.shipments[0]) + '。只提交购物单时，简短写完下单即可。' +
          '同轮还有对白或动作时，照常承接当前场景。订单、商品、价格和余额都是陈言的私人信息，除非他主动告知或出示，林微不知情。'
          + inventoryStoryRules + expectedArrivalStory + arrivalStory
      return { text, data: { economy: receipt }, prompt: '【陈言本轮交易，只读】' + detail + '余额' + yuan(balance) + '。由程序结算，不计算或修改经济变量。' }
    }

    const scale = 10000
    const units = n => String(n / scale)
    const safe = n => {
      if (!Number.isSafeInteger(n)) throw Error('超出交易范围')
      return n
    }
    function valueOfLots(lots, price) {
      return tradeAmount(lots, price, false)
    }
    function tradeAmount(lots, price, buy) {
      const amount = safe(lots * price) / scale
      return buy ? Math.ceil(amount) : Math.floor(amount)
    }
    function portfolio(stat, quotes) {
      const book = stat.经济?.交易 || {}
      const positions = quotes.map((q,i) => book.positions?.[i] || { lots: 0, cost: 0 })
      const mark = (list, field) => list.reduce((sum,p,i) => sum + valueOfLots(p.lots, quotes[i][field]), 0)
      const value = mark(positions, 'price')
      const profit = value + (book.flow || 0)
      const start = book.day === stat.时空.累计天数 ? book.start : profit - value + mark(positions, 'open')
      return { positions, value, profit, today: profit - start, start }
    }
    // 旧持仓仍以万分之一股记账。买入步长为百分之一股。
    const buyStep = scale / 100
    function minimumBuy(price) {
      return Math.ceil(100 * scale / (price * buyStep)) * buyStep
    }
    function buyPortion(balance, price, quarters) {
      const steps = BigInt(balance) * BigInt(scale) * BigInt(quarters) / (4n * BigInt(price) * BigInt(buyStep))
      return Number(steps) * buyStep
    }
    function sellForAmount(cents, price, heldLots) {
      const proceeds = valueOfLots(heldLots, price)
      if (cents > proceeds) throw Error('超过可卖金额 ' + yuan(proceeds))
      if (cents === proceeds) return heldLots
      // 以最少的股数达到目标金额，若一步跨过该金额，则少卖一个万分位。
      const target = BigInt(cents) * BigInt(scale)
      const stepPrice = BigInt(price)
      const lots = Number((target + stepPrice - 1n) / stepPrice)
      return valueOfLots(lots, price) > cents ? lots - 1 : lots
    }
    function quoteTrade(stat, draft, quotes) {
      const { coin, side, lots, price } = draft
      if (!Number.isInteger(coin) || coin < 0 || coin >= quotes.length ||
          !['buy','sell'].includes(side) || !Number.isSafeInteger(lots) || lots <= 0) throw Error('交易参数无效')
      const q = quotes[coin]
      if (price !== q.price) throw Error('报价已变化，请刷新')
      const buy = side === 'buy'
      const { positions, start } = portfolio(stat, quotes)
      const held = positions[coin]
      if (!buy && lots > held.lots) throw Error('持仓不足')
      if (buy && lots % buyStep) throw Error('买入最多两位小数')
      if (buy && lots < minimumBuy(price)) throw Error('至少买入 ' + units(minimumBuy(price)) + ' 股，成交额须满 ¥1')
      // 扣款向上取分，入账向下取分。只有明确确认的整仓清理允许零到账。
      const amount = valueOfLots(lots, price)
      const dust = !buy && lots === held.lots && !amount
      if (dust && draft.clearDust !== true) throw Error('不足一分，请确认零到账清仓')
      if (!dust && draft.clearDust !== undefined) throw Error('清仓条件已变化')
      if (!amount && !dust) throw Error('卖出不足一分，请增加数量或选择全卖')
      if (!buy && lots < held.lots && !valueOfLots(held.lots - lots, price))
        throw Error('余仓不足一分，请减少卖出数量或选择全卖')
      const delta = buy ? -tradeAmount(lots, price, true) : amount
      const balance = safe((stat.经济 || legacyWallet).余额分 + delta)
      if (balance < 0) throw Error('余额不足')
      const remaining = safe(held.lots + (buy ? lots : -lots))
      safe(remaining * 20000)
      const cost = buy ? safe(held.cost - delta) : Number(BigInt(held.cost) * BigInt(remaining) / BigInt(held.lots))
      positions[coin] = { lots: remaining, cost }
      const day = stat.时空.累计天数
      const clock = stat.时空.当前时间
      return { kind: 'trade', delta, balance, minutes: 0,
        orders: [], items: [], trade: { day, clock, coin, name: q.name, side, price, lots, delta },
        position: positions[coin], coin, start }
    }

    const inventoryStoryRules = '网购到期自动入库，当轮可交代到货，程序结算后下一轮起可使用或送出。未到期的订单仍在等待。'
    const expectedArrivalStory = '只有正文因当前情节自然明确推进到相应到货日或时刻，且有合适的镜头，才在到期之后顺笔写到货。勿为了到货推进时间或中断场景。'
    const arrivalStory = '用一两句旁白交代具体商品、数量和怎么到手，例如早晨门边已放着送到的包裹，也可简短回顾。合并同场到货。勿为交代来路替陈言取件、开门、拆用或送人，也别写他睡着时主动收货。略过派送流程，林微只知道她在情节中实际看到或听到的事。'

    function arrivalLabel({ dueDay, at }) {
      if (dueDay !== undefined) return '第' + dueDay + '天自动收入背包'
      // 已付款的旧订单继续按原先承诺的时间兑现。
      const clock = [Math.floor(at / 60) % 24, at % 60].map(n => String(n).padStart(2, '0')).join(':')
      return '第' + Math.floor(at / 1440) + '天 ' + clock + '自动收入背包'
    }
    function inventoryText(wallet) {
      const book = wallet?.物品
      if (!book) return ''
      const list = field => products.flatMap(([name]) => book[field][name] ? [name + '×' + book[field][name]] : []).join('、') || '无'
      return '陈言持有：' + list('owned') + '。林微已收：' + list('given') + '。已消耗：' + list('used') +
        '。待收货：' + (book.pending.map(i => i.name + '×' + i.count + ' ' + arrivalLabel(i)).join('、') || '无')
    }

    function inventoryArrivalContext(stat, previousTurn, gameTime) {
      const book = stat.经济?.物品
      const arrival = book?.arrival
      const text = []
      if (arrival?.turn === previousTurn) {
        const items = arrival.items.map(item => item.name + '×' + item.count + '（' + arrivalLabel(item) + '）').join('、')
        text.push(`【上轮已到货】截至第${arrival.day}天 ${arrival.clock}，陈言已收到${items}。以上一轮正文为准。已经交代怎么收到的直接接续，其余在本轮就近用旁白补一句，先交代来路再写玩家所要求的使用或赠送。`)
      }
      if (book?.pending.length) {
        text.push(`【待收货叙事条件】本轮从${gameTime}开始。上面的待收货清单是未来安排。${expectedArrivalStory}`)
      }
      return text.length ? '\n' + text.join('\n') + '\n' + arrivalStory : ''
    }

    function giftQuote(stat, { product, count, note }) {
      if (!Number.isInteger(product) || product < 0 || product >= products.length ||
          !Number.isSafeInteger(count) || count < 1 || typeof note !== 'string' || note.length > 100) throw Error('赠送参数无效')
      const name = products[product][0]
      if (count > (stat.经济?.物品?.owned?.[name] || 0)) throw Error('可赠数量不足')
      if (!together(stat)) throw Error('请与林微当面赠送')
      return { kind:'gift', gift:{ name, count }, orders:[], delta:0, balance:stat.经济.余额分 }
    }
    function together(stat) {
      const t = stat.时空
      return !!t.主角位置 && t.主角位置 === t.林微位置 && (!t.林微在场状态 || t.林微在场状态 === '同处一室')
    }
    function inventoryAfter(stat, receipt, day, clock, facts, story = '', togetherAtEnd = false, turn) {
      const old = stat.经济?.物品
      if (!old && !receipt?.shipments) return
      const book = { owned:{...old?.owned}, given:{...old?.given}, used:{...old?.used}, pending:[], feedback:[] }
      const arrived = []
      const now = day * 1440 + startMinute({ 时空:{当前时间:clock} })
      const gift = receipt?.gift
      const seen = new Set()
      let transferred = false
      for (const line of String(facts || '').split(/[；;\n]/)) {
        const [action, name, raw, proof] = line.trim().split('|').map(x => x.trim())
        const count = Number(raw)
        const giving = action === '收下'
        if (!products.some(([n]) => n === name) || seen.has(action + name) || !Number.isSafeInteger(count) ||
            count < 1 || !(book.owned[name] >= count) || !proof || proof.length < 2 || !story.includes(proof)) continue
        if (gift && (!giving || name !== gift.name || count > gift.count)) continue
        if (giving ? !together(stat) && !togetherAtEnd : action !== '消耗') continue
        seen.add(action + name)
        book.owned[name] -= count
        const target = giving ? book.given : book.used
        target[name] = safe((target[name] || 0) + count)
        if (giving) transferred = true
        book.feedback.push((giving ? '林微收下 ' : '已消耗 ') + name + ' × ' + count)
      }
      if (gift && !transferred) book.feedback.push('未确认收下，仍由你持有')
      if (receipt?.kind === 'shop') {
        const items = receipt.items.map(({ name, count }) => name + ' × ' + count).join('、')
        book.feedback.push('网购已下单 ' + items + ' · 实付 ' + yuan(-receipt.delta) + ' · 余额 ' + yuan(receipt.balance) + ' · ' + arrivalLabel(receipt.shipments[0]))
      }
      // 本轮结束才到货的物品从下一轮起可送。
      for (const item of [...(old?.pending || []), ...(receipt?.shipments || [])]) {
        const { name, count, dueDay, at } = item
        const pending = dueDay === undefined ? at > now : dueDay > day
        const batch = pending ? book.pending : arrived
        const same = batch.find(row => row.name === name && row.dueDay === dueDay && row.at === at)
        if (same) same.count = safe(same.count + count)
        else batch.push({ ...item })
        if (!pending) {
          book.owned[name] = safe((book.owned[name] || 0) + count)
          book.feedback.push('已自动收入背包 ' + name + ' × ' + count)
        }
      }
      // 只保存本轮实际入库的批次，重生成按前态重算，不从库存推断到货。
      if (arrived.length && Number.isSafeInteger(turn)) book.arrival = { turn, day, clock, items: arrived }
      return book
    }

    // --- module: ui/styles.js ---
    // 《同居女友（林微）· MVU》统一状态栏与随身手机样式定义及注入
    const STYLE_ID = 'linwei-unified-status-styles'

    const UNIFIED_CSS = `
    .lw-panel-root {
      --bg-card: #ffffff;
      --bg-hero: linear-gradient(135deg, #fff5f8 0%, #f5f3ff 56%, #f8fafc 100%);
      --bg-sub: #f8fafc;
      --bg-pill: #f1f5f9;
      --bg-hover: #f1f5f9;
      --border: #e2e8f0;
      --border-soft: #edf2f7;
      --ink: #1e293b;
      --ink-2: #475569;
      --ink-3: #64748b;
      --rose: #d6568c;
      --rose-soft: rgba(214, 86, 140, 0.12);
      --rose-border: rgba(214, 86, 140, 0.35);
      --violet: #6d5ce7;
      --violet-soft: rgba(109, 92, 231, 0.12);
      --violet-border: rgba(109, 92, 231, 0.35);
      --emerald: #0f8b5f;
      --emerald-soft: rgba(16, 185, 129, 0.12);
      --emerald-border: rgba(16, 185, 129, 0.35);
      --amber: #b45309;
      --amber-soft: rgba(245, 158, 11, 0.14);
      --amber-border: rgba(245, 158, 11, 0.38);
      --track: #e2e8f0;
      --shadow: 0 4px 18px rgba(15, 23, 42, 0.06);

      /* 拟真手机变量（浅色） */
      --lp-bezel-edge: #4e4c56;
      --lp-bezel-body: #111118;
      --lp-bezel-inner: #060609;
      --lp-screen-bg: linear-gradient(168deg, #faf7fc 0%, #f3eff8 58%, #ece7f4 100%);
      --lp-screen-ink: #1f1b2e;
      --lp-screen-muted: #68607d;
      --lp-screen-subtle: #8c84a3;
      --lp-topbar-bg: rgba(255, 255, 255, 0.82);
      --lp-topbar-border: rgba(31, 27, 46, 0.08);
      --lp-card-bg: rgba(255, 255, 255, 0.94);
      --lp-card-border: rgba(31, 27, 46, 0.09);
      --lp-bubble-her-bg: #ffffff;
      --lp-bubble-her-border: rgba(31, 27, 46, 0.08);
      --lp-bubble-her-ink: #1f1b2e;
      --lp-bubble-me-bg: linear-gradient(135deg, #34c759 0%, #1fb148 100%);
      --lp-bubble-me-ink: #ffffff;
      --lp-input-bg: rgba(255, 255, 255, 0.96);
      --lp-input-border: rgba(31, 27, 46, 0.14);
      --lp-tabbar-bg: rgba(252, 250, 255, 0.94);
      --lp-blue: #3b6fd8;
      --lp-ok: #1ea866;
      --lp-warn: #c47f17;
      --lp-err: #d64545;
      --lp-home-bar: rgba(31, 27, 46, 0.3);
      --lp-photo-frame-bg: #fffdf9;
      --lp-photo-frame-border: rgba(124, 96, 70, 0.2);
      --lp-photo-frame-shadow: 0 4px 14px rgba(58, 42, 28, 0.11), 0 1px 2px rgba(58, 42, 28, 0.06);
      --lp-photo-canvas-bg: linear-gradient(150deg, #fdf6ec 0%, #f6ebdd 48%, #efe2d5 100%);
      --lp-photo-canvas-border: rgba(140, 108, 78, 0.2);
      --lp-photo-ink: #3c2f26;
      --lp-photo-meta: #8a7360;
      --lp-photo-corner: rgba(140, 108, 78, 0.5);
      --lp-photo-tag-bg: rgba(255, 252, 246, 0.8);

      margin-top: 0;
      width: 100%;
      container-type: inline-size;
      font: 12px/1.5 -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
      color: var(--ink);
      box-sizing: border-box;
    }
    @media (prefers-color-scheme: dark) {
      .lw-panel-root {
    --bg-card: #161422;
    --bg-hero: linear-gradient(145deg, rgba(214, 104, 155, 0.18) 0%, rgba(127, 106, 232, 0.14) 55%, rgba(18, 17, 29, 0.96) 100%);
    --bg-sub: rgba(255, 255, 255, 0.04);
    --bg-pill: rgba(255, 255, 255, 0.08);
    --bg-hover: rgba(255, 255, 255, 0.11);
    --border: rgba(255, 255, 255, 0.11);
    --border-soft: rgba(255, 255, 255, 0.07);
    --ink: #f4effa;
    --ink-2: #cfc6df;
    --ink-3: #9b90b2;
    --rose: #f48fb8;
    --rose-soft: rgba(244, 143, 184, 0.18);
    --rose-border: rgba(244, 143, 184, 0.45);
    --violet: #a79bff;
    --violet-soft: rgba(167, 155, 255, 0.18);
    --violet-border: rgba(167, 155, 255, 0.45);
    --emerald: #6ee7b7;
    --emerald-soft: rgba(110, 231, 183, 0.15);
    --emerald-border: rgba(110, 231, 183, 0.38);
    --amber: #fde68a;
    --amber-soft: rgba(251, 191, 36, 0.16);
    --amber-border: rgba(251, 191, 36, 0.42);
    --track: rgba(255, 255, 255, 0.12);
    --shadow: 0 8px 24px rgba(0, 0, 0, 0.35);

    --lp-bezel-edge: #56535f;
    --lp-bezel-body: #0c0c12;
    --lp-bezel-inner: #050507;
    --lp-screen-bg: linear-gradient(165deg, #2a203b 0%, #171525 56%, #0f101a 100%);
    --lp-screen-ink: #f6f3ff;
    --lp-screen-muted: rgba(244, 239, 250, 0.72);
    --lp-screen-subtle: rgba(244, 239, 250, 0.48);
    --lp-topbar-bg: rgba(15, 14, 24, 0.74);
    --lp-topbar-border: rgba(255, 255, 255, 0.09);
    --lp-card-bg: rgba(255, 255, 255, 0.075);
    --lp-card-border: rgba(255, 255, 255, 0.1);
    --lp-bubble-her-bg: rgba(255, 255, 255, 0.13);
    --lp-bubble-her-border: rgba(255, 255, 255, 0.09);
    --lp-bubble-her-ink: #f6f3ff;
    --lp-input-bg: rgba(255, 255, 255, 0.1);
    --lp-input-border: rgba(255, 255, 255, 0.16);
    --lp-tabbar-bg: rgba(12, 12, 20, 0.88);
    --lp-blue: #8ec5ff;
    --lp-ok: #5be09d;
    --lp-warn: #f6c453;
    --lp-err: #ff9c9c;
    --lp-home-bar: rgba(255, 255, 255, 0.5);
    --lp-photo-frame-bg: #231f2e;
    --lp-photo-frame-border: rgba(244, 219, 198, 0.16);
    --lp-photo-frame-shadow: 0 6px 18px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.06);
    --lp-photo-canvas-bg: linear-gradient(150deg, #2e2539 0%, #231d2e 52%, #1b1725 100%);
    --lp-photo-canvas-border: rgba(244, 210, 186, 0.16);
    --lp-photo-ink: #f4ebe3;
    --lp-photo-meta: rgba(235, 214, 196, 0.68);
    --lp-photo-corner: rgba(244, 200, 170, 0.44);
    --lp-photo-tag-bg: rgba(18, 15, 26, 0.58);
      }
    }
    [data-theme="dark"] .lw-panel-root,
    .dark .lw-panel-root {
      --bg-card: #161422;
      --bg-hero: linear-gradient(145deg, rgba(214, 104, 155, 0.18) 0%, rgba(127, 106, 232, 0.14) 55%, rgba(18, 17, 29, 0.96) 100%);
      --bg-sub: rgba(255, 255, 255, 0.04);
      --bg-pill: rgba(255, 255, 255, 0.08);
      --bg-hover: rgba(255, 255, 255, 0.11);
      --border: rgba(255, 255, 255, 0.11);
      --border-soft: rgba(255, 255, 255, 0.07);
      --ink: #f4effa;
      --ink-2: #cfc6df;
      --ink-3: #9b90b2;
      --rose: #f48fb8;
      --rose-soft: rgba(244, 143, 184, 0.18);
      --rose-border: rgba(244, 143, 184, 0.45);
      --violet: #a79bff;
      --violet-soft: rgba(167, 155, 255, 0.18);
      --violet-border: rgba(167, 155, 255, 0.45);
      --emerald: #6ee7b7;
      --emerald-soft: rgba(110, 231, 183, 0.15);
      --emerald-border: rgba(110, 231, 183, 0.38);
      --amber: #fde68a;
      --amber-soft: rgba(251, 191, 36, 0.16);
      --amber-border: rgba(251, 191, 36, 0.42);
      --track: rgba(255, 255, 255, 0.12);
      --shadow: 0 8px 24px rgba(0, 0, 0, 0.35);

      --lp-bezel-edge: #56535f;
      --lp-bezel-body: #0c0c12;
      --lp-bezel-inner: #050507;
      --lp-screen-bg: linear-gradient(165deg, #2a203b 0%, #171525 56%, #0f101a 100%);
      --lp-screen-ink: #f6f3ff;
      --lp-screen-muted: rgba(244, 239, 250, 0.72);
      --lp-screen-subtle: rgba(244, 239, 250, 0.48);
      --lp-topbar-bg: rgba(15, 14, 24, 0.74);
      --lp-topbar-border: rgba(255, 255, 255, 0.09);
      --lp-card-bg: rgba(255, 255, 255, 0.075);
      --lp-card-border: rgba(255, 255, 255, 0.1);
      --lp-bubble-her-bg: rgba(255, 255, 255, 0.13);
      --lp-bubble-her-border: rgba(255, 255, 255, 0.09);
      --lp-bubble-her-ink: #f6f3ff;
      --lp-input-bg: rgba(255, 255, 255, 0.1);
      --lp-input-border: rgba(255, 255, 255, 0.16);
      --lp-tabbar-bg: rgba(12, 12, 20, 0.88);
      --lp-blue: #8ec5ff;
      --lp-ok: #5be09d;
      --lp-warn: #f6c453;
      --lp-err: #ff9c9c;
      --lp-home-bar: rgba(255, 255, 255, 0.5);
      --lp-photo-frame-bg: #231f2e;
      --lp-photo-frame-border: rgba(244, 219, 198, 0.16);
      --lp-photo-frame-shadow: 0 6px 18px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.06);
      --lp-photo-canvas-bg: linear-gradient(150deg, #2e2539 0%, #231d2e 52%, #1b1725 100%);
      --lp-photo-canvas-border: rgba(244, 210, 186, 0.16);
      --lp-photo-ink: #f4ebe3;
      --lp-photo-meta: rgba(235, 214, 196, 0.68);
      --lp-photo-corner: rgba(244, 200, 170, 0.44);
      --lp-photo-tag-bg: rgba(18, 15, 26, 0.58);
    }
    .lw-panel-root * { box-sizing: border-box; }

    .lw-hist-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 7px 11px;
      border-radius: 11px;
      border: 1px solid var(--border);
      background: var(--bg-card);
      font-size: 11.5px;
      color: var(--ink-2);
      cursor: pointer;
      width: 100%;
      text-align: left;
      font-family: inherit;
    }
    .lw-hist-bar:hover { background: var(--bg-hover); }

    .lw-panel {
      border: 1px solid var(--border);
      border-radius: 14px;
      background: var(--bg-card);
      box-shadow: var(--shadow);
      overflow: hidden;
      width: 100%;
    }

    /* Header */
    .lw-hero {
      padding: 10px 11px;
      background: var(--bg-hero);
      border-bottom: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .lw-clock-col { min-width: 0; display: flex; flex-direction: column; gap: 5px; }
    .lw-clock-row { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
    .lw-clock { font-size: 24px; font-weight: 800; letter-spacing: -0.5px; line-height: 1; font-variant-numeric: tabular-nums; color: var(--ink); }
    .lw-date-meta { font-size: 11.5px; font-weight: 600; color: var(--ink-2); }
    .lw-pill-row { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; }
    .lw-pill {
      display: inline-flex; align-items: center; gap: 4px;
      padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600;
      background: var(--bg-pill); border: 1px solid var(--border); color: var(--ink-2); white-space: nowrap;
    }
    .lw-pill-rose { background: var(--rose-soft); border-color: var(--rose-border); color: var(--rose); }
    .lw-pill-violet { background: var(--violet-soft); border-color: var(--violet-border); color: var(--violet); }
    .lw-pill-emerald { background: var(--emerald-soft); border-color: var(--emerald-border); color: var(--emerald); }
    .lw-pill-amber { background: var(--amber-soft); border-color: var(--amber-border); color: var(--amber); }

    .lw-rel-col { min-width: 0; display: flex; flex-direction: column; gap: 6px; }
    .lw-rel-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; flex-wrap: wrap; }
    .lw-aff-meta { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 11px; color: var(--ink-2); }
    .lw-aff-val { font-weight: 700; font-variant-numeric: tabular-nums; color: var(--rose); }
    .lw-bar-track { position: relative; height: 7px; border-radius: 999px; background: var(--track); overflow: hidden; margin-top: 4px; }
    .lw-bar-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #f472b6, #a855f7); transition: width 240ms ease; }
    .lw-bar-cap-mark { position: absolute; top: 0; bottom: 0; width: 2px; background: #f59e0b; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.15); }

    .lw-tabs {
      padding: 6px 8px 3px;
      border-bottom: 1px solid var(--border);
      background: var(--bg-sub);
    }
    .lw-tabs-primary, .lw-tabs-secondary {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 3px;
    }
    .lw-tabs-primary {
      padding: 2px;
      border: 1px solid var(--border);
      border-radius: 9px;
      background: var(--bg-card);
    }
    .lw-tabs-secondary { margin-top: 3px; }
    .lw-tab-btn {
      min-width: 0;
      min-height: 28px;
      appearance: none;
      border: 1px solid transparent;
      background: transparent;
      color: var(--ink-2);
      border-radius: 7px;
      padding: 5px 2px;
      font: inherit;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      transition: all 140ms ease;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 3px;
    }
    .lw-econ, .lw-routes, .lw-checkout { display: grid; gap: 7px; font-size: 12px; color: var(--ink-2); font-variant-numeric: tabular-nums; }
    .lw-econ button { appearance: none; cursor: pointer; font: inherit; color: var(--ink); background: var(--bg-sub); border: 1px solid var(--border); border-radius: 8px; padding: 6px; }
    .lw-econ button:hover:not(:disabled) { border-color: var(--violet); }
    .lw-econ button[aria-pressed=true] { background: var(--violet-soft); border-color: var(--violet); color: var(--violet); }
    .lw-econ button:disabled { opacity: .48; cursor: default; }
    .lw-econ b { color: var(--emerald); }
    .lw-market, .lw-market-list { display:grid; gap:8px; min-width:0; }
    .lw-market nav button { min-width:0; font-weight:600; }
    .lw-market-card { display:grid; gap:8px; padding:10px; border-radius:10px; background:var(--bg-hero); }
    .lw-market-metrics { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,100px),1fr)); gap:7px 10px; }
    .lw-market-metric { display:grid; align-content:start; gap:2px; min-width:0; overflow-wrap:anywhere; }
    .lw-market-metric > span, .lw-stock-name small, .lw-position-heading > span:not(.lw-market-metric) { color:var(--ink-2); font-size:11px; }
    .lw-market-metric strong { color:var(--ink); font-size:13px; }
    .lw-market-assets > .lw-market-metric strong, .lw-market-stock .lw-position-heading .lw-market-metric strong { font-size:20px; }
    .lw-market-stock h3 { margin:0; color:var(--ink); font-size:16px; }
    .lw-market-card .lw-market-metrics { border-top:1px solid var(--border); padding-top:7px; }
    .lw-market-change { display:grid; gap:2px; text-align:right; overflow-wrap:anywhere; }
    .lw-market-change span { font-size:11px; }
    .lw-econ .lw-quote-row { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,.72fr) minmax(0,.8fr) auto;
      align-items:center; gap:6px; padding:8px; text-align:right; overflow-wrap:anywhere; }
    .lw-stock-name { display:flex; align-items:center; flex-wrap:wrap; gap:2px 6px; text-align:left; }
    .lw-stock-name small { padding:1px 4px; border-radius:4px; color:var(--violet); background:var(--violet-soft); }
    .lw-econ .lw-position-row { display:grid; gap:7px; padding:9px; text-align:left; }
    .lw-position-heading { display:flex; justify-content:space-between; align-items:center; gap:4px 10px; flex-wrap:wrap; }
    .lw-position-heading > strong { color:var(--ink); font-size:14px; }
    .lw-market-back { justify-self:start; }
    .lw-market-empty { margin:4px 0; }
    .lw-market svg { display:block; width:100%; }
    .lw-chart-buy { color:var(--emerald); }
    .lw-chart-sell { color:var(--rose); }
    .lw-chart-fill { fill:currentColor; }
    .lw-chart-fill line { stroke:currentColor; stroke-opacity:.4; }
    .lw-chart-fill circle { stroke:var(--bg-card); stroke-width:1; }
    .lw-chart-fill rect { fill:var(--bg-card); stroke:currentColor; }
    .lw-chart-fill text { font-size:11px; font-weight:700; }
    .lw-items input { width:100%; box-sizing:border-box; background:var(--bg-sub); color:var(--ink); border:1px solid var(--border); border-radius:8px; padding:8px; }
    .lw-order { display:grid; gap:8px; min-width:0; padding:10px; border:1px solid var(--border); border-radius:10px; background:var(--bg-sub); }
    .lw-order-total { display:flex; align-items:baseline; justify-content:space-between; gap:4px 10px; flex-wrap:wrap;
      border-top:1px solid var(--border); padding-top:7px; }
    .lw-order-total strong { color:var(--ink); font-size:19px; overflow-wrap:anywhere; }
    .lw-order-fields { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,104px),1fr)); gap:6px; }
    .lw-order-field { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:3px; border:1px solid var(--border);
      border-radius:8px; background:var(--bg-card); padding:5px 8px; cursor:text; }
    .lw-order-field > :first-child { grid-column:1 / -1; font-size:11px; }
    .lw-order-field input { width:100%; min-width:0; box-sizing:border-box; background:transparent; color:var(--ink);
      border:0; padding:2px 0; font:inherit; font-size:16px; }
    .lw-order-field:focus-within { border-color:var(--violet); }
    .lw-order .lw-shifts { flex-wrap:nowrap; }
    .lw-order .lw-shifts button { min-width:0; padding-inline:2px; white-space:nowrap; }
    .lw-order .lw-confirm { padding:10px; }
    .lw-market summary { cursor:pointer; }
    .lw-fill { padding:6px 0; border-bottom:1px solid var(--border); }
    .lw-cash, .lw-totals, .lw-shifts { display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; }
    .lw-cash { background: var(--bg-hero); border-radius: 10px; padding: 9px 11px; line-height: 1.6; }
    .lw-cash strong { display: block; font-size: 18px; color: var(--ink); }
    .lw-cash > :last-child { text-align: right; }
    .lw-route { display: grid; grid-template-columns: 1fr auto; text-align: left; gap: 3px; }
    .lw-route b { grid-row: span 2; align-self: center; }
    .lw-route small { color: var(--ink-3); font-size: 11px; }
    .lw-product { display: grid; grid-template-columns: 1fr auto 26px 18px 26px; align-items: center; gap: 4px; text-align: center; }
    .lw-product > :first-child { text-align: left; }
    .lw-product button { padding: 3px; font-size: 14px; }
    .lw-product b { color: var(--ink); margin-right: 4px; }
    .lw-shifts button { flex: 1; }
    .lw-econ .lw-confirm { background: #6351cf; color: white; flex: 2; font-weight: 600; }
    .lw-checkout { position: sticky; bottom: 0; padding: 9px 0 3px; background: var(--bg-card); border-top: 1px solid var(--border); }
    .lw-econ [role=alert] { color: var(--rose); }
    .lw-tab-btn:hover { background: var(--bg-hover); color: var(--ink); }
    .lw-tabs-primary .lw-tab-btn { font-size: 12px; }
    .lw-tabs-primary .lw-tab-btn.active { background: var(--rose-soft); border-color: var(--rose-border); color: var(--rose); }
    .lw-tabs-secondary .lw-tab-btn.active { color: var(--rose); box-shadow: inset 0 -2px var(--rose-border); }
    .lw-tab-dot {
      display: inline-grid;
      place-items: center;
      min-width: 15px;
      height: 15px;
      padding: 0 4px;
      border-radius: 999px;
      background: #ff3b30;
      color: #fff;
      font-size: 9.5px;
      font-weight: 700;
      line-height: 1;
    }

    /* Body & Cards */
    .lw-body { padding: 10px 12px; display: flex; flex-direction: column; gap: 9px; }
    .lw-card { border: 1px solid var(--border-soft); border-radius: 10px; background: var(--bg-sub); padding: 9px 11px; display: flex; flex-direction: column; gap: 7px; min-width: 0; }
    .lw-card-hd { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 11px; font-weight: 700; color: var(--ink-2); }
    .lw-card-sub { font-size: 10.5px; font-weight: 600; color: var(--ink-3); }

    /* Overview */
    .lw-ov-loc { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; }
    .lw-loc-box { border: 1px solid var(--border); border-radius: 8px; padding: 7px 9px; background: var(--bg-card); display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .lw-loc-who { font-size: 10.5px; color: var(--ink-3); font-weight: 600; }
    .lw-loc-name { font-size: 12.5px; font-weight: 700; color: var(--ink); }

    /* Room map */
    .lw-zone-label { font-size: 10.5px; font-weight: 700; color: var(--ink-3); margin-top: 2px; }
    .lw-room-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); gap: 5px; }
    .lw-room-cell { border: 1px solid var(--border); border-radius: 8px; padding: 6px; background: var(--bg-card); display: flex; flex-direction: column; gap: 3px; min-width: 0; }
    .lw-room-cell.has-hero { border-color: var(--violet-border); background: var(--violet-soft); }
    .lw-room-cell.has-linwei { border-color: var(--rose-border); background: var(--rose-soft); }
    .lw-room-cell.has-both { border-color: var(--emerald-border); background: var(--emerald-soft); }
    .lw-room-title { font-size: 11px; font-weight: 700; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .lw-room-tags { display: flex; flex-wrap: wrap; gap: 3px; min-height: 16px; }
    .lw-rtag { font-size: 9.5px; font-weight: 700; padding: 0 5px; border-radius: 999px; line-height: 16px; }
    .lw-rtag-me { background: var(--violet); color: #fff; }
    .lw-rtag-her { background: var(--rose); color: #fff; }
    .lw-rtag-idle { color: var(--ink-3); font-weight: 500; }

    /* Stages & tasks */
    .lw-stage-track { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; }
    .lw-stage-node { border: 1px solid var(--border); border-radius: 8px; padding: 6px; background: var(--bg-card); display: flex; flex-direction: column; gap: 2px; text-align: center; min-width: 0; }
    .lw-stage-node.done { border-color: var(--emerald-border); background: var(--emerald-soft); }
    .lw-stage-node.current { border-color: var(--rose-border); background: var(--rose-soft); }
    .lw-stage-node.locked { opacity: 0.55; }
    .lw-stage-idx { font-size: 10px; font-weight: 700; color: var(--ink-3); }
    .lw-stage-node.current .lw-stage-idx { color: var(--rose); }
    .lw-stage-node.done .lw-stage-idx { color: var(--emerald); }
    .lw-stage-name { font-size: 11.5px; font-weight: 700; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .lw-stage-cap { font-size: 10px; color: var(--ink-3); font-variant-numeric: tabular-nums; }

    .lw-task-list { display: flex; flex-direction: column; gap: 5px; }
    .lw-task-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 8px; background: var(--bg-card); border: 1px solid var(--border-soft); font-size: 11.5px; }
    .lw-task-left { display: flex; align-items: center; gap: 6px; min-width: 0; }
    .lw-task-check { font-weight: 800; font-variant-numeric: tabular-nums; flex-shrink: 0; }
    .lw-task-row.done .lw-task-check { color: var(--emerald); }
    .lw-task-row.todo .lw-task-check { color: var(--ink-3); }
    .lw-task-row.done .lw-task-label { color: var(--ink); font-weight: 600; }
    .lw-task-row.todo .lw-task-label { color: var(--ink-2); }
    .lw-task-kind { font-size: 10px; padding: 1px 6px; border-radius: 999px; font-weight: 600; flex-shrink: 0; }
    .lw-kind-code { background: var(--violet-soft); color: var(--violet); border: 1px solid var(--violet-border); }
    .lw-kind-llm { background: var(--bg-pill); color: var(--ink-3); border: 1px solid var(--border); }

    /* 5-phase Cycle cards (no ruler) */
    .lw-cycle-legend { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; }
    .lw-cycle-item {
      position: relative; overflow: hidden; padding: 8px 4px 6px; border-radius: 8px;
      text-align: center; font-size: 10.5px; border: 1px solid var(--border-soft);
      color: var(--ink-3); background: var(--bg-card);
      display: flex; flex-direction: column; align-items: center; gap: 2px;
    }
    .lw-cycle-item::before { content: ""; position: absolute; top: 0; left: 0; right: 0; height: 3px; background: var(--phase-color, var(--border)); opacity: 0.45; }
    .lw-cycle-item.active {
      border-color: var(--phase-color, var(--rose-border));
      background: color-mix(in srgb, var(--phase-color, var(--rose)) 11%, var(--bg-card));
      color: var(--ink); font-weight: 700;
    }
    .lw-cycle-item.active::before { opacity: 1; height: 4px; }
    .lw-cycle-days { font-size: 9.5px; opacity: 0.76; font-variant-numeric: tabular-nums; }
    .lw-cycle-badge { margin-top: 2px; font-size: 9.5px; line-height: 1.2; padding: 1px 5px; border-radius: 999px; font-weight: 700; color: #fff; background: var(--phase-color, var(--rose)); }
    .lw-cycle-note { font-size: 11.5px; padding: 6px 8px; border-radius: 7px; background: var(--bg-card); border: 1px solid var(--border-soft); color: var(--ink-2); }
    .lw-cycle-note.quiet { color: var(--ink-3); font-size: 11px; }

    /* Memory, Appointments & Outfit */
    .lw-appt-empty { font-size: 11.5px; color: var(--ink-3); padding: 6px 9px; border-radius: 8px; border: 1px dashed var(--border); background: var(--bg-card); }
    .lw-agenda-day + .lw-agenda-day { margin-top: 9px; }
    .lw-agenda-date { display: flex; align-items: center; gap: 9px; color: var(--ink-2); font-size: 11px; font-weight: 700; }
    .lw-agenda-date::after { content: ""; height: 1px; flex: 1; background: var(--border); }
    .lw-appt-list { list-style: none; margin: 5px 0 0; padding: 0; }
    .lw-appt-item { display: grid; grid-template-columns: 40px minmax(0, 1fr); position: relative; padding: 3px 0 7px 14px; }
    .lw-appt-item:last-child { padding-bottom: 0; }
    .lw-appt-item:not(:last-child)::before { content: ""; position: absolute; top: 11px; bottom: -11px; left: 4px; width: 1px; background: var(--border); }
    .lw-appt-item::after { content: ""; position: absolute; top: 9px; left: 2px; width: 5px; height: 5px; border-radius: 50%; background: var(--violet); }
    .lw-appt-item.is-scene::after { background: var(--ink-3); opacity: .55; }
    .lw-appt-item.is-due::after { background: var(--emerald); box-shadow: 0 0 0 3px var(--emerald-soft); }
    .lw-appt-item.is-overdue::after { background: var(--rose); }
    .lw-appt-details { min-width: 0; overflow-wrap: anywhere; white-space: normal; }
    .lw-appt-meta { font-size: 11px; color: var(--ink-3); line-height: 1.5; margin-top: 1px; }
    .lw-appt-row { display: flex; align-items: center; gap: 2px 6px; flex-wrap: wrap; }
    .lw-appt-time { font-size: 11px; color: var(--ink-2); line-height: 17px; font-variant-numeric: tabular-nums; }
    .lw-appt-time span { display: block; }
    .lw-appt-badges { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; }
    .lw-appt-src { font-size: 9.5px; line-height: 1.25; padding: 1.5px 5.5px; border-radius: 999px; font-weight: 700; border: 1px solid var(--border); background: var(--bg-soft); color: var(--ink-3); }
    .lw-appt-src.is-appointment { border-color: var(--violet-border, var(--rose-border)); background: var(--violet-soft, var(--rose-soft)); color: var(--violet, var(--rose)); }
    .lw-appt-badge { font-size: 10px; line-height: 1.25; padding: 2px 6px; border-radius: 999px; font-weight: 700; border: 1px solid var(--border); background: var(--bg-soft); color: var(--ink-2); }
    .lw-appt-badge.is-upcoming { border-color: var(--border); background: var(--bg-soft); color: var(--ink-2); }
    .lw-appt-badge.is-due { border-color: var(--emerald-border); background: var(--emerald-soft); color: var(--emerald); }
    .lw-appt-badge.is-overdue { border-color: var(--rose-border); background: var(--rose-soft); color: var(--rose); }
    .lw-appt-badge.is-completed { border-color: var(--emerald-border); background: var(--bg-soft); color: var(--ink-3); }
    .lw-appt-title { font-size: 12px; font-weight: 600; color: var(--ink); line-height: 1.45; }
    .lw-appt-done-details { margin-top: 6px; border-top: 1px dashed var(--border); padding-top: 6px; }
    .lw-appt-done-summary { display: flex; align-items: center; justify-content: space-between; cursor: pointer; font-size: 11px; font-weight: 600; color: var(--ink-2); list-style: none; user-select: none; }
    .lw-appt-done-summary::-webkit-details-marker { display: none; }
    .lw-appt-done-summary + .lw-agenda-day { margin-top: 8px; }
    .lw-outfit-tags { display: flex; flex-wrap: wrap; gap: 5px; }
    .lw-otag { font-size: 11px; padding: 3px 8px; border-radius: 7px; background: var(--bg-card); border: 1px solid var(--border); color: var(--ink-2); font-weight: 500; }

    /* ========== Tab 5: 细长竖屏拟真 iPhone（居中显示，不撑宽） ========== */
    .lw-phone-stage {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 6px 0 4px;
      gap: 6px;
    }
    .lw-iphone {
      position: relative;
      width: min(320px, 100%);
      max-width: 100%;
      height: 576px;
      border: 2.5px solid var(--lp-bezel-edge);
      border-radius: 36px;
      padding: 5px;
      background: var(--lp-bezel-body);
      box-shadow:
    0 14px 34px rgba(0, 0, 0, 0.34),
    inset 0 0 0 1px rgba(255, 255, 255, 0.1);
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .lw-iphone::after {
      content: "";
      position: absolute;
      inset: 0;
      border-radius: 32px;
      pointer-events: none;
      box-shadow:
    inset 0 0 0 5px var(--lp-bezel-inner),
    inset 0 0 0 5.5px rgba(255, 255, 255, 0.08);
      z-index: 6;
    }
    .lw-screen {
      position: relative;
      flex: 1 1 auto;
      min-height: 0;
      border-radius: 28px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      background: var(--lp-screen-bg);
      color: var(--lp-screen-ink);
    }
    .lw-statusbar {
      position: relative;
      z-index: 5;
      height: 32px;
      display: grid;
      grid-template-columns: 1fr 78px 1fr;
      align-items: center;
      padding: 4px 16px 0;
      font-size: 11px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      flex: none;
    }
    .lw-island {
      position: relative;
      width: 74px;
      height: 19px;
      border-radius: 10px;
      background: #050507;
      margin: 0 auto;
      box-shadow: inset 0 0 0 0.5px rgba(255, 255, 255, 0.14);
    }
    .lw-island::after {
      content: "";
      position: absolute;
      right: 8px;
      top: 50%;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      transform: translateY(-50%);
      background: radial-gradient(circle at 35% 35%, #3b4b7a 0%, #101322 70%);
    }
    .lw-sys-icons { display: inline-flex; align-items: center; justify-content: flex-end; gap: 4px; font-size: 10px; opacity: 0.88; }

    .lw-appbar {
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      padding: 6px 12px 7px;
      border-bottom: 1px solid var(--lp-topbar-border);
      background: var(--lp-topbar-bg);
      backdrop-filter: blur(10px);
      flex: none;
    }
    .lw-appbar-title { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 700; min-width: 0; }
    .lw-presence-pill {
      display: inline-flex; align-items: center; gap: 4px; padding: 1px 7px; border-radius: 999px;
      font-size: 10px; font-weight: 600; border: 1px solid var(--lp-card-border); background: var(--lp-card-bg); color: var(--lp-screen-muted); white-space: nowrap;
    }
    .lw-presence-pill.is-online { color: var(--lp-ok); border-color: color-mix(in srgb, var(--lp-ok) 38%, transparent); }
    .lw-presence-pill.is-bath { color: var(--lp-warn); border-color: color-mix(in srgb, var(--lp-warn) 42%, transparent); }
    .lw-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; flex: none; }
    .lw-appbar-btn {
      appearance: none; border: 1px solid var(--lp-card-border); background: var(--lp-card-bg); color: var(--lp-screen-ink);
      border-radius: 999px; padding: 3px 9px; font: inherit; font-size: 11px; font-weight: 600; cursor: pointer; white-space: nowrap;
    }
    .lw-appbar-btn.is-accent { background: linear-gradient(135deg, #d95b90, #7f6ae8); border-color: transparent; color: #fff; }
    .lw-appbar-btn:disabled { opacity: 0.45; cursor: not-allowed; }

    .lw-banner {
      margin: 6px 10px 0; padding: 6px 9px; border-radius: 10px; font-size: 11px; line-height: 1.45;
      display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; flex: none;
      border: 1px solid var(--lp-card-border); background: var(--lp-card-bg);
    }
    .lw-banner.is-warn { color: var(--lp-warn); border-color: color-mix(in srgb, var(--lp-warn) 42%, transparent); background: color-mix(in srgb, var(--lp-warn) 12%, transparent); }
    .lw-banner.is-err { color: var(--lp-err); border-color: color-mix(in srgb, var(--lp-err) 42%, transparent); background: color-mix(in srgb, var(--lp-err) 12%, transparent); }
    .lw-banner-x { appearance: none; border: 0; background: transparent; color: inherit; cursor: pointer; font-size: 13px; line-height: 1; padding: 0 2px; }

    .lw-phone-body { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
    .lw-avatar { width: 26px; height: 26px; border-radius: 8px; display: grid; place-items: center; font-size: 12px; font-weight: 800; flex: none; color: #fff; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.16); }
    .lw-avatar.is-linwei { background: linear-gradient(135deg, #f48fb8, #8b7ae8); }
    .lw-avatar.is-chenyan { background: linear-gradient(135deg, #38bdf8, #22c55e); }

    .lw-chat-list { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 10px 10px 8px; display: flex; flex-direction: column; gap: 9px; }
    .lw-empty { margin: 14px 4px; padding: 16px 12px; text-align: center; font-size: 11.5px; line-height: 1.6; color: var(--lp-screen-subtle); border: 1px dashed var(--lp-card-border); border-radius: 14px; }
    .lw-msg-row { display: flex; align-items: flex-start; gap: 7px; width: 100%; }
    .lw-msg-row.is-self { flex-direction: row-reverse; }
    .lw-msg-col { display: flex; flex-direction: column; max-width: 78%; gap: 4px; }
    .lw-msg-col.has-photo { max-width: 84%; width: 214px; }
    .lw-msg-row.is-self .lw-msg-col { align-items: flex-end; }
    .lw-msg-row.is-other .lw-msg-col { align-items: flex-start; }
    .lw-bubble { padding: 7px 11px; font-size: 12px; line-height: 1.48; word-break: break-word; white-space: pre-wrap; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08); }
    .lw-msg-row.is-self .lw-bubble { border-radius: 15px 15px 4px 15px; background: var(--lp-bubble-me-bg); color: var(--lp-bubble-me-ink); }
    .lw-msg-row.is-other .lw-bubble { border-radius: 15px 15px 15px 4px; background: var(--lp-bubble-her-bg); border: 1px solid var(--lp-bubble-her-border); color: var(--lp-bubble-her-ink); }
    .lw-msg-foot { display: flex; align-items: center; gap: 5px; font-size: 9.5px; color: var(--lp-screen-subtle); padding: 0 2px; }
    .lw-unread-tag { color: var(--lp-warn); font-weight: 700; }

    /* 极简纯文字照片框 */
    .lw-polaroid {
      width: 100%;
      padding: 8px 10px;
      border-radius: 8px;
      background: var(--lp-photo-canvas-bg);
      border: 1px solid var(--lp-photo-frame-border);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .lw-polaroid-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 10px;
      line-height: 1.3;
      color: var(--lp-photo-meta);
    }
    .lw-polaroid-label {
      font-weight: 600;
      opacity: 0.78;
    }
    .lw-polaroid-meta {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      opacity: 0.72;
      font-variant-numeric: tabular-nums;
    }
    .lw-polaroid-desc {
      font-size: 12px;
      line-height: 1.58;
      color: var(--lp-photo-ink);
      white-space: pre-wrap;
      word-break: break-word;
    }

    .lw-photo-chip {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 4px 10px;
      border-top: 1px solid var(--lp-topbar-border);
      background: color-mix(in srgb, var(--rose) 10%, var(--lp-topbar-bg));
      font-size: 10.5px;
      color: var(--lp-screen-ink);
      flex: none;
    }
    .lw-photo-chip-txt {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .lw-photo-clear {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--lp-screen-subtle);
      font: inherit;
      font-size: 11px;
      cursor: pointer;
      padding: 0 3px;
      flex: none;
    }
    .lw-plus-btn {
      appearance: none;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      border: 1px solid var(--lp-input-border);
      background: var(--lp-card-bg);
      color: var(--lp-screen-ink);
      font-size: 17px;
      font-weight: 500;
      line-height: 1;
      display: grid;
      place-items: center;
      cursor: pointer;
      flex: none;
      transition: transform 150ms ease, border-color 140ms ease, background 140ms ease;
    }
    .lw-plus-btn.is-open {
      transform: rotate(45deg);
      border-color: var(--rose-border);
      background: var(--rose-soft);
      color: var(--rose);
    }
    .lw-plus-btn:disabled { opacity: 0.42; cursor: not-allowed; }
    .lw-plus-drawer {
      border-top: 1px solid var(--lp-topbar-border);
      background: var(--lp-topbar-bg);
      padding: 9px 10px 10px;
      display: flex;
      flex-direction: column;
      gap: 7px;
      flex: none;
    }
    .lw-plus-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
      padding: 4px 2px;
    }
    .lw-plus-tile {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--lp-screen-ink);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      cursor: pointer;
      font: inherit;
      font-size: 10.5px;
      font-weight: 600;
      padding: 2px 0;
    }
    .lw-plus-tile:disabled { opacity: 0.45; cursor: not-allowed; }
    .lw-plus-icon {
      position: relative;
      width: 44px;
      height: 44px;
      border-radius: 12px;
      border: 1px solid var(--lp-card-border);
      background: var(--lp-card-bg);
      display: grid;
      place-items: center;
      font-size: 20px;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
    }
    .lw-plus-count {
      position: absolute;
      top: -4px;
      right: -4px;
      min-width: 16px;
      height: 16px;
      padding: 0 4px;
      border-radius: 999px;
      background: var(--rose);
      color: #fff;
      font-size: 9px;
      font-weight: 700;
      display: grid;
      place-items: center;
    }
    .lw-drawer-hd {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-size: 10.5px;
      font-weight: 700;
      color: var(--lp-screen-muted);
    }
    .lw-drawer-back {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--lp-screen-ink);
      font: inherit;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      padding: 0;
    }
    .lw-camera { max-height: 85%; overflow-y: auto; }
    .lw-camera > * { flex: none; }
    .lw-camera .lw-chat-textarea { flex: none; width: 100%; overflow-y: auto; border-radius: 10px; }
    .lw-camera .lw-polaroid { max-height: 110px; overflow-y: auto; }
    .lw-snap-actions {
      flex-wrap: wrap;
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
    }
    .lw-album-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px;
      max-height: 146px;
      overflow-y: auto;
      padding-right: 1px;
    }
    .lw-album-grid.is-compact {
      max-height: 124px;
    }
    .lw-album-item {
      appearance: none;
      text-align: left;
      font: inherit;
      padding: 5px 5px 6px;
      border-radius: 8px;
      background: var(--lp-photo-frame-bg);
      border: 1.5px solid var(--lp-photo-frame-border);
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
      display: flex;
      flex-direction: column;
      gap: 4px;
      cursor: pointer;
      min-width: 0;
    }
    .lw-album-item.is-selected {
      border-color: var(--rose);
      box-shadow: 0 0 0 1px var(--rose-border);
    }
    .lw-album-thumb {
      padding: 5px 6px;
      border-radius: 4px;
      background: var(--lp-photo-canvas-bg);
      border: 1px solid var(--lp-photo-canvas-border);
      color: var(--lp-photo-ink);
      font-size: 10px;
      line-height: 1.42;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
      min-height: 44px;
    }
    .lw-album-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      font-size: 9px;
      color: var(--lp-photo-meta);
    }
    .lw-album-src {
      padding: 0 4px;
      border-radius: 4px;
      background: var(--lp-photo-tag-bg);
      font-weight: 700;
    }
    .lw-album-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding-top: 2px;
    }
    .lw-album-pick-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .lw-photo-input { font-size: 11.5px; }

    .lw-emoji-bar { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 4px 9px 3px; border-top: 1px solid var(--lp-topbar-border); background: var(--lp-topbar-bg); flex: none; }
    .lw-emoji-strip { display: flex; align-items: center; gap: 4px; overflow-x: auto; flex: 1 1 auto; min-width: 0; scrollbar-width: none; }
    .lw-emoji-strip::-webkit-scrollbar { display: none; }
    .lw-emoji-btn { appearance: none; border: 0; background: var(--lp-card-bg); border-radius: 7px; padding: 2px 6px; font-size: 12.5px; cursor: pointer; flex: none; }
    .lw-cand-trigger {
      appearance: none;
      flex: none;
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 2.5px 8px;
      border-radius: 999px;
      border: 1px solid color-mix(in srgb, var(--rose) 42%, var(--lp-card-border));
      background: color-mix(in srgb, var(--rose) 12%, var(--lp-card-bg));
      color: var(--rose);
      font: inherit;
      font-size: 10.5px;
      font-weight: 700;
      line-height: 1.3;
      cursor: pointer;
      white-space: nowrap;
      transition: background 140ms ease, border-color 140ms ease, transform 120ms ease;
    }
    .lw-cand-trigger:hover:not(:disabled) {
      background: color-mix(in srgb, var(--rose) 20%, var(--lp-card-bg));
      border-color: var(--rose);
    }
    .lw-cand-trigger.is-open {
      background: linear-gradient(135deg, #d95b90, #7f6ae8);
      border-color: transparent;
      color: #fff;
    }
    .lw-cand-trigger:disabled { opacity: 0.56; cursor: not-allowed; }
    .lw-cand-panel {
      flex: none;
      display: flex;
      flex-direction: column;
      gap: 5px;
      padding: 6px 9px 7px;
      border-top: 1px solid var(--lp-topbar-border);
      background: color-mix(in srgb, var(--lp-topbar-bg) 92%, var(--lp-card-bg));
      backdrop-filter: blur(10px);
    }
    .lw-cand-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-size: 10.5px;
      font-weight: 700;
      color: var(--lp-screen-muted);
    }
    .lw-cand-ops { display: inline-flex; align-items: center; gap: 4px; flex: none; }
    .lw-cand-mini-btn {
      appearance: none;
      border: 1px solid var(--lp-card-border);
      background: var(--lp-card-bg);
      color: var(--lp-screen-muted);
      border-radius: 999px;
      padding: 1.5px 7px;
      font: inherit;
      font-size: 10px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    .lw-cand-mini-btn:hover:not(:disabled) { color: var(--lp-screen-ink); border-color: var(--rose); }
    .lw-cand-mini-btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .lw-cand-list {
      display: flex;
      flex-direction: column;
      gap: 5px;
      max-height: 158px;
      overflow-y: auto;
    }
    .lw-cand-row {
      display: flex;
      align-items: center;
      gap: 5px;
      width: 100%;
      min-width: 0;
    }
    .lw-cand-pill {
      appearance: none;
      flex: 1 1 auto;
      min-width: 0;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 2px;
      padding: 6px 9px;
      border-radius: 12px;
      border: 1px solid var(--lp-card-border);
      background: var(--lp-card-bg);
      color: var(--lp-screen-ink);
      font: inherit;
      font-size: 11.5px;
      line-height: 1.42;
      text-align: left;
      cursor: pointer;
      white-space: normal;
      overflow-wrap: anywhere;
      word-break: break-word;
      transition: border-color 140ms ease, background 140ms ease;
    }
    .lw-cand-pill:hover:not(:disabled) {
      border-color: color-mix(in srgb, var(--rose) 65%, transparent);
      background: color-mix(in srgb, var(--rose) 8%, var(--lp-card-bg));
    }
    .lw-cand-pill.is-selected {
      border-color: var(--rose);
      background: color-mix(in srgb, var(--rose) 14%, var(--lp-card-bg));
      box-shadow: 0 0 0 1px color-mix(in srgb, var(--rose) 28%, transparent);
    }
    .lw-cand-pill:disabled { opacity: 0.5; cursor: not-allowed; }
    .lw-cand-label {
      display: inline-block;
      padding: 0 5px;
      border-radius: 999px;
      font-size: 9.5px;
      font-weight: 700;
      color: var(--rose);
      background: color-mix(in srgb, var(--rose) 13%, transparent);
      line-height: 1.45;
    }
    .lw-cand-text {
      display: block;
      width: 100%;
      white-space: normal;
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    .lw-cand-send {
      appearance: none;
      flex: none;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      border: 1px solid color-mix(in srgb, #1fb148 45%, var(--lp-card-border));
      background: color-mix(in srgb, #34c759 14%, var(--lp-card-bg));
      color: var(--lp-ok);
      font-size: 12px;
      font-weight: 800;
      display: grid;
      place-items: center;
      cursor: pointer;
    }
    .lw-cand-send:hover:not(:disabled) {
      background: linear-gradient(135deg, #34c759, #1fb148);
      border-color: transparent;
      color: #fff;
    }
    .lw-cand-send:disabled { opacity: 0.42; cursor: not-allowed; }
    .lw-cand-state {
      padding: 7px 9px;
      border-radius: 10px;
      border: 1px dashed var(--lp-card-border);
      background: var(--lp-card-bg);
      font-size: 11px;
      line-height: 1.45;
      color: var(--lp-screen-muted);
      text-align: center;
    }
    .lw-cand-state.is-err {
      color: var(--lp-err);
      border-color: color-mix(in srgb, var(--lp-err) 40%, transparent);
      background: color-mix(in srgb, var(--lp-err) 10%, var(--lp-card-bg));
    }
    .lw-composer { display: flex; align-items: flex-end; gap: 6px; padding: 5px 9px 7px; background: var(--lp-topbar-bg); flex: none; }
    .lw-pill-input { flex: 1 1 auto; min-width: 0; border-radius: 999px; border: 1px solid var(--lp-input-border); background: var(--lp-input-bg); color: var(--lp-screen-ink); font: inherit; font-size: 12px; padding: 6px 11px; outline: none; }
    .lw-pill-input:focus-visible { border-color: var(--rose); }
    .lw-chat-textarea {
      flex: 1 1 auto;
      min-width: 0;
      min-height: 30px;
      max-height: 92px;
      border-radius: 15px;
      border: 1px solid var(--lp-input-border);
      background: var(--lp-input-bg);
      color: var(--lp-screen-ink);
      font: inherit;
      font-size: 12px;
      line-height: 1.45;
      padding: 5.5px 11px;
      outline: none;
      resize: none;
      overflow-y: hidden;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      word-break: break-word;
      box-sizing: border-box;
    }
    .lw-chat-textarea:focus-visible { border-color: var(--rose); }
    .lw-cmt-textarea { max-height: 76px; }
    .lw-send-circle { appearance: none; width: 28px; height: 28px; border-radius: 50%; border: 0; background: linear-gradient(135deg, #34c759, #1fb148); color: #fff; font-size: 14px; font-weight: 800; display: grid; place-items: center; cursor: pointer; flex: none; }
    .lw-send-circle:disabled { opacity: 0.42; cursor: not-allowed; }
    .lw-readonly-note { text-align: center; padding: 6px 10px; font-size: 10.5px; color: var(--lp-screen-subtle); border-top: 1px solid var(--lp-topbar-border); background: var(--lp-topbar-bg); }

    /* 朋友圈 */
    .lw-moments-scroll { flex: 1 1 auto; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; padding-bottom: 10px; }
    .lw-cover { padding: 14px 12px 12px; background: linear-gradient(135deg, rgba(244, 114, 182, 0.86) 0%, rgba(139, 92, 246, 0.88) 100%); color: #fff; display: flex; align-items: flex-end; justify-content: space-between; gap: 10px; flex: none; }
    .lw-cover-name { font-size: 14px; font-weight: 800; text-shadow: 0 1px 4px rgba(0, 0, 0, 0.2); }
    .lw-cover-bio { font-size: 10.5px; opacity: 0.9; }
    .lw-post-box { margin: 0 10px; padding: 9px; border-radius: 12px; border: 1px solid color-mix(in srgb, var(--rose) 48%, transparent); background: var(--lp-card-bg); display: flex; flex-direction: column; gap: 6px; }
    .lw-textarea { width: 100%; min-height: 52px; resize: vertical; border-radius: 9px; border: 1px solid var(--lp-input-border); background: var(--lp-input-bg); color: var(--lp-screen-ink); font: inherit; font-size: 12px; padding: 6px 8px; outline: none; white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; box-sizing: border-box; }
    .lw-post-foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; }
    .lw-check { display: inline-flex; align-items: center; gap: 4px; font-size: 10.5px; color: var(--lp-screen-muted); cursor: pointer; }
    .lw-moment-card { margin: 0 10px; padding: 9px 10px; border-radius: 13px; border: 1px solid var(--lp-card-border); background: var(--lp-card-bg); display: flex; gap: 8px; }
    .lw-moment-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
    .lw-moment-head { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; }
    .lw-moment-author { font-size: 12px; font-weight: 700; color: var(--rose); }
    .lw-moment-author.is-chenyan { color: var(--lp-ok); }
    .lw-moment-time { font-size: 10px; color: var(--lp-screen-subtle); }
    .lw-moment-text { font-size: 12px; line-height: 1.5; white-space: pre-wrap; word-break: break-word; }
    .lw-moment-loc { font-size: 10.5px; color: var(--lp-blue); }
    .lw-moment-ops { display: flex; align-items: center; gap: 6px; padding-top: 2px; }
    .lw-op-btn { appearance: none; border: 1px solid var(--lp-card-border); background: transparent; color: var(--lp-screen-muted); border-radius: 999px; padding: 2px 8px; font: inherit; font-size: 10.5px; font-weight: 600; cursor: pointer; }
    .lw-op-btn.is-liked { color: var(--rose); border-color: color-mix(in srgb, var(--rose) 45%, transparent); background: color-mix(in srgb, var(--rose) 12%, transparent); }
    .lw-social-box { margin-top: 2px; padding: 5px 8px; border-radius: 8px; background: color-mix(in srgb, var(--lp-screen-ink) 5%, transparent); font-size: 11px; display: flex; flex-direction: column; gap: 3px; }
    .lw-likes-line { color: var(--rose); font-weight: 600; }
    .lw-cmt-author { font-weight: 700; color: var(--lp-screen-ink); }
    .lw-cmt-time { margin-left: 5px; font-size: 9.5px; color: var(--lp-screen-subtle); }
    .lw-cmt-form { display: flex; flex-direction: column; gap: 5px; padding-top: 4px; }
    .lw-cmt-row { display: flex; gap: 5px; align-items: flex-end; }

    /* 手机主屏 */
    .lw-homescreen { flex: 1 1 auto; display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 22px 16px 14px; }
    .lw-lock-clock { text-align: center; }
    .lw-lock-time { font-size: 42px; font-weight: 700; letter-spacing: -1px; line-height: 1; font-variant-numeric: tabular-nums; }
    .lw-lock-date { font-size: 11.5px; color: var(--lp-screen-muted); margin-top: 6px; }
    .lw-app-grid { display: flex; justify-content: center; gap: 28px; width: 100%; }
    .lw-app-icon-btn { position: relative; appearance: none; border: 0; background: transparent; color: var(--lp-screen-ink); display: flex; flex-direction: column; align-items: center; gap: 6px; cursor: pointer; font: inherit; font-size: 11px; font-weight: 600; }
    .lw-app-tile { width: 52px; height: 52px; border-radius: 14px; display: grid; place-items: center; font-size: 24px; box-shadow: 0 6px 14px rgba(0, 0, 0, 0.24); }
    .lw-app-tile.is-wx { background: linear-gradient(180deg, #5bf675, #0cbd2a); }
    .lw-app-tile.is-pyq { background: linear-gradient(135deg, #f472b6, #8b5cf6); }
    .lw-red-dot { position: absolute; top: -4px; right: -2px; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px; background: #ff3b30; color: #fff; font-size: 10px; font-weight: 700; display: grid; place-items: center; }

    .lw-tabbar { display: grid; grid-template-columns: 1fr 1fr; border-top: 1px solid var(--lp-topbar-border); background: var(--lp-tabbar-bg); backdrop-filter: blur(10px); flex: none; }
    .lw-tabbar-btn { appearance: none; border: 0; background: transparent; color: var(--lp-screen-muted); padding: 6px 4px 4px; display: inline-flex; align-items: center; justify-content: center; gap: 5px; font: inherit; font-size: 11.5px; font-weight: 600; cursor: pointer; }
    .lw-tabbar-btn.is-active { color: var(--rose); }
    .lw-tabbar-badge { min-width: 16px; height: 16px; padding: 0 4px; border-radius: 999px; background: #ff3b30; color: #fff; font-size: 9.5px; font-weight: 700; display: inline-grid; place-items: center; }
    .lw-home-bar { appearance: none; border: 0; background: var(--lp-tabbar-bg); height: 16px; width: 100%; display: flex; align-items: center; justify-content: center; cursor: pointer; flex: none; }
    .lw-home-bar i { display: block; width: 92px; height: 4px; border-radius: 999px; background: var(--lp-home-bar); }

    @container (max-width: 340px) {
      .lw-cycle-legend { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .lw-ov-loc { grid-template-columns: 1fr; }
      .lw-tab-btn { font-size: 10.5px; }
    }

    /* 正文就地内嵌手机消息卡（微信 / 朋友圈 + 纯文字拍立得） */
    .dsh-tavern-plugin-media[data-owner="linwei-mvu-controller"] {
      margin: 8px 0;
      padding: 0;
      max-width: 100%;
      text-align: left;
      background: transparent;
      border: 0;
      box-shadow: none;
    }
    .lw-inline-card {
      --lp-photo-frame-bg: linear-gradient(180deg, #fffdf9 0%, #f6efe7 100%);
      --lp-photo-frame-border: rgba(180, 142, 114, 0.28);
      --lp-photo-frame-shadow: 0 2px 8px rgba(30, 20, 12, 0.08);
      --lp-photo-canvas-bg: linear-gradient(145deg, rgba(255, 245, 238, 0.92), rgba(244, 240, 252, 0.88));
      --lp-photo-canvas-border: rgba(180, 142, 114, 0.24);
      --lp-photo-corner: rgba(180, 130, 110, 0.55);
      --lp-photo-tag-bg: rgba(255, 255, 255, 0.82);
      --lp-photo-ink: #3c2f2f;
      --lp-photo-meta: #7c6760;
      box-sizing: border-box;
      width: 100%;
      max-width: 560px;
      padding: 9px 12px 10px;
      border-radius: 12px;
      border: 1px solid color-mix(in srgb, currentColor 14%, transparent);
      border-left: 3px solid #8b7ae8;
      background: color-mix(in srgb, currentColor 4%, transparent);
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-family: inherit;
    }
    .lw-inline-card.lw-inline-wechat.is-linwei {
      border-color: color-mix(in srgb, #8b7ae8 24%, transparent);
      border-left-color: #8b7ae8;
      background: color-mix(in srgb, #8b7ae8 6%, transparent);
    }
    .lw-inline-card.lw-inline-moment {
      border-left-color: #ec4899;
    }
    .lw-inline-card.lw-inline-moment.is-linwei {
      border-color: color-mix(in srgb, #ec4899 24%, transparent);
      border-left-color: #ec4899;
      background: color-mix(in srgb, #ec4899 5%, transparent);
    }
    .lw-inline-card.is-player {
      border-color: color-mix(in srgb, #22c55e 28%, transparent);
      border-left-color: #22c55e;
      background: color-mix(in srgb, #22c55e 8%, transparent);
    }
    .lw-inline-card.is-streaming {
      border-style: dashed;
      border-left-style: solid;
    }
    .lw-inline-hd {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 11.5px;
      line-height: 1.3;
      opacity: 0.88;
    }
    .lw-inline-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-weight: 700;
      letter-spacing: 0.1px;
    }
    .lw-inline-badge.is-linwei {
      color: #6d5ce7;
    }
    .lw-inline-card.lw-inline-moment .lw-inline-badge.is-linwei {
      color: #d6568c;
    }
    .lw-inline-badge.is-player {
      color: #15803d;
    }
    .lw-inline-dot {
      width: 7px;
      height: 7px;
      border-radius: 999px;
      flex: none;
      background: linear-gradient(135deg, #f48fb8, #8b7ae8);
    }
    .lw-inline-dot.is-moment {
      background: #ec4899;
    }
    .lw-inline-dot.is-player {
      background: linear-gradient(135deg, #34c759, #1fb148);
    }
    .lw-inline-time {
      font-size: 10.5px;
      opacity: 0.72;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .lw-inline-body {
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .lw-inline-text {
      font-size: 0.96em;
      line-height: 1.65;
      white-space: pre-wrap;
      word-break: break-word;
      overflow-wrap: anywhere;
    }
    .lw-inline-quote {
      font-size: 0.86em;
      line-height: 1.5;
      opacity: 0.76;
      padding-left: 8px;
      border-left: 2px solid color-mix(in srgb, currentColor 20%, transparent);
      white-space: pre-wrap;
      word-break: break-word;
      overflow-wrap: anywhere;
    }
    .lw-inline-loc {
      font-size: 11px;
      opacity: 0.74;
    }
    .lw-inline-polaroid {
      max-width: 340px;
    }
    @media (prefers-color-scheme: dark) {
      .lw-inline-card {
    --lp-photo-frame-bg: linear-gradient(180deg, #272226 0%, #1e1a1e 100%);
    --lp-photo-frame-border: rgba(244, 180, 198, 0.22);
    --lp-photo-frame-shadow: 0 2px 10px rgba(0, 0, 0, 0.34);
    --lp-photo-canvas-bg: linear-gradient(145deg, rgba(48, 38, 46, 0.92), rgba(34, 34, 48, 0.9));
    --lp-photo-canvas-border: rgba(244, 180, 198, 0.18);
    --lp-photo-corner: rgba(244, 180, 198, 0.48);
    --lp-photo-tag-bg: rgba(20, 18, 24, 0.72);
    --lp-photo-ink: #f3e8ee;
    --lp-photo-meta: #bcaab5;
      }
      .lw-inline-badge.is-linwei { color: #c4b5fd; }
      .lw-inline-card.lw-inline-moment .lw-inline-badge.is-linwei { color: #f9a8d4; }
      .lw-inline-badge.is-player { color: #6ee7b7; }
    }
    :is(.dark, [data-theme="dark"], [data-color-scheme="dark"]) .lw-inline-card {
      --lp-photo-frame-bg: linear-gradient(180deg, #272226 0%, #1e1a1e 100%);
      --lp-photo-frame-border: rgba(244, 180, 198, 0.22);
      --lp-photo-frame-shadow: 0 2px 10px rgba(0, 0, 0, 0.34);
      --lp-photo-canvas-bg: linear-gradient(145deg, rgba(48, 38, 46, 0.92), rgba(34, 34, 48, 0.9));
      --lp-photo-canvas-border: rgba(244, 180, 198, 0.18);
      --lp-photo-corner: rgba(244, 180, 198, 0.48);
      --lp-photo-tag-bg: rgba(20, 18, 24, 0.72);
      --lp-photo-ink: #f3e8ee;
      --lp-photo-meta: #bcaab5;
    }
    :is(.dark, [data-theme="dark"], [data-color-scheme="dark"]) .lw-inline-badge.is-linwei { color: #c4b5fd; }
    :is(.dark, [data-theme="dark"], [data-color-scheme="dark"]) .lw-inline-card.lw-inline-moment .lw-inline-badge.is-linwei { color: #f9a8d4; }
    :is(.dark, [data-theme="dark"], [data-color-scheme="dark"]) .lw-inline-badge.is-player { color: #6ee7b7; }
    `

    function ensureStyles() {
      if (typeof document === 'undefined') return
      const current = document.getElementById(STYLE_ID)
      if (current) {
        // 热替换会复用页面，旧组件插入的样式节点仍在。
        if (current.textContent !== UNIFIED_CSS) current.textContent = UNIFIED_CSS
        return
      }
      const el = document.createElement('style')
      el.id = STYLE_ID
      el.textContent = UNIFIED_CSS
      document.head.appendChild(el)
    }

    // --- module: ui/helpers.js ---
    // 《同居女友（林微）· MVU》客户端常量、格式化工具、共享小组件与候选项缓存

    const PLUGIN = 'linwei-mvu-controller'
    const VIEW_ID = 'linwei-status-bar'
    const MEDIA_WECHAT_KIND = `${PLUGIN}/wechat`
    const MEDIA_MOMENT_KIND = `${PLUGIN}/moment`

    const HOME_ROOMS = ['客厅沙发', '客厅画架', '开放厨房', '我的卧室', '林微卧室', '洗手间', '浴室']
    const OUT_ROOMS = ['街角咖啡馆', '街区商店', '公司', '晚风游乐场']
    const STAGES = [
      { idx: 1, name: '陌生合租', cap: 25 },
      { idx: 2, name: '渐渐熟络', cap: 55 },
      { idx: 3, name: '心照不宣', cap: 80 },
      { idx: 4, name: '正式恋爱', cap: 100 },
    ]
    const CYCLE_PHASES = [
      { name: '生理期', days: 'D1-5', color: '#f87171' },
      { name: '卵泡期', days: 'D6-13', color: '#34d399' },
      { name: '排卵期', days: 'D14-16', color: '#f472b6' },
      { name: '黄体期', days: 'D17-24', color: '#60a5fa' },
      { name: '经前敏感', days: 'D25-28', color: '#fbbf24' },
    ]
    const QUICK_EMOJIS = ['😊', '😳', '😂', '🥺', '🍵', '🎨', '❤️', '🙏']

    function call(ui, action, args) {
      if (!ui || typeof ui.callHost !== 'function') {
        return Promise.reject(new Error('宿主未提供 callHost 接口'))
      }
      return ui.callHost(`${PLUGIN}/${action}`, args || {})
    }

    async function sendToMainChat(ui, gameId, text) {
      if (!ui || !gameId || !text) return
      if (typeof ui.submitInput === 'function') {
        try {
          await ui.submitInput({ gameId, text })
          return
        } catch {}
      }
      if (typeof ui.setInput === 'function') {
        try {
          ui.setInput({ gameId, text })
        } catch {}
      }
    }

    const str = (v, fallback) => (v === undefined || v === null || v === '' ? (fallback || '—') : String(v))


    function getStageTasks(stageIndex, tasks, currentDay) {
      const t = tasks || {}
      const idx = Number(stageIndex) || 1
      const dayNum = Math.max(1, Math.floor(Number(currentDay) || 1))
      if (idx === 1) {
        return [
          { label: '好感达标（≥25）', done: Boolean(t.好感达标), kind: 'code' },
          { label: `同居满 2 天（当前第 ${dayNum} 天）`, done: dayNum >= 2, kind: 'code' },
          { label: '破冰谈心', done: Boolean(t.破冰谈心), kind: 'llm' },
        ]
      }
      if (idx === 2) {
        return [
          { label: '好感达标（≥55）', done: Boolean(t.好感达标), kind: 'code' },
          { label: `同居满 4 天（当前第 ${dayNum} 天）`, done: dayNum >= 4, kind: 'code' },
          { label: '咖啡馆偶遇或约会', done: Boolean(t.咖啡馆偶遇或约会), kind: 'code' },
          { label: '真诚安抚烦恼', done: Boolean(t.真诚安抚烦恼), kind: 'llm' },
        ]
      }
      if (idx === 3) {
        return [
          { label: '好感达标（≥80）', done: Boolean(t.好感达标), kind: 'code' },
          { label: `同居满 7 天（当前第 ${dayNum} 天）`, done: dayNum >= 7, kind: 'code' },
          { label: '正式告白回应', done: Boolean(t.正式告白回应), kind: 'llm' },
        ]
      }
      return [{ label: '已进入正式恋爱自由日常', done: true, kind: 'code' }]
    }

    function getCycleSensationText(cyclePhase, legacySensation) {
      if (legacySensation && legacySensation !== '—') return String(legacySensation)
      if (cyclePhase === '生理期') return '小腹微凉有点怕冷，偏爱热饮与安静陪伴'
      if (cyclePhase === '经前敏感') return '情绪略微脆弱，更需要温柔倾听'
      return '平稳'
    }

    function presenceMeta(context) {
      const presence = context?.presence || ''
      if (presence === '洗浴中') return { label: '洗浴中', cls: 'is-bath' }
      if (presence === '已入睡') return { label: '已入睡', cls: 'is-sleep' }
      return { label: '在线', cls: 'is-online' }
    }

    function SignalIcon() {
      return h('svg', { width: 13, height: 10, viewBox: '0 0 13 10', 'aria-hidden': true },
        h('rect', { x: 0, y: 7, width: 2.2, height: 3, rx: 0.6, fill: 'currentColor' }),
        h('rect', { x: 3.4, y: 5, width: 2.2, height: 5, rx: 0.6, fill: 'currentColor' }),
        h('rect', { x: 6.8, y: 2.5, width: 2.2, height: 7.5, rx: 0.6, fill: 'currentColor' }),
        h('rect', { x: 10.2, y: 0.5, width: 2.2, height: 9.5, rx: 0.6, fill: 'currentColor', opacity: 0.45 }))
    }

    function BatteryIcon() {
      return h('svg', { width: 18, height: 10, viewBox: '0 0 18 10', 'aria-hidden': true },
        h('rect', { x: 0.6, y: 1, width: 14.5, height: 8, rx: 2, fill: 'none', stroke: 'currentColor', strokeWidth: 1.1 }),
        h('rect', { x: 2.2, y: 2.6, width: 10.2, height: 4.8, rx: 1, fill: 'currentColor' }),
        h('rect', { x: 16, y: 3.2, width: 1.4, height: 3.6, rx: 0.6, fill: 'currentColor', opacity: 0.7 }))
    }

    function PolaroidPhotoCard({ photo, gameTime, location }) {
      const desc = String(photo || '').trim()
      if (!desc) return null
      const metaParts = [location ? String(location).trim() : '', gameTime ? String(gameTime).trim() : ''].filter(Boolean)
      return h('div', { className: 'lw-polaroid', role: 'figure', 'aria-label': `文字照片：${desc}` },
        h('div', { className: 'lw-polaroid-head' },
          h('span', { className: 'lw-polaroid-label' }, '照片'),
          metaParts.length ? h('span', { className: 'lw-polaroid-meta' }, metaParts.join(' · ')) : null),
        h('div', { className: 'lw-polaroid-desc' }, desc))
    }

    function TaskList({ list }) {
      return h('div', { className: 'lw-task-list' },
        list.map((item, i) => h('div', { key: `t${i}`, className: 'lw-task-row ' + (item.done ? 'done' : 'todo') },
          h('span', { className: 'lw-task-left' },
            h('span', { className: 'lw-task-check' }, item.done ? '[✓]' : '[ ]'),
            h('span', { className: 'lw-task-label' }, item.label)),
          h('span', { className: 'lw-task-kind ' + (item.kind === 'code' ? 'lw-kind-code' : 'lw-kind-llm') },
            item.kind === 'code' ? '程序硬任务' : '剧情软任务'))))
    }

    function RoomGrid({ rooms, heroLoc, linweiLoc }) {
      const list = rooms.slice()
      if (rooms === OUT_ROOMS) {
        if (heroLoc && heroLoc !== '—' && !HOME_ROOMS.includes(heroLoc) && !list.includes(heroLoc)) list.push(heroLoc)
        if (linweiLoc && linweiLoc !== '—' && !HOME_ROOMS.includes(linweiLoc) && !list.includes(linweiLoc)) list.push(linweiLoc)
      }
      return h('div', { className: 'lw-room-grid' },
        list.map(room => {
          const isMe = heroLoc === room
          const isHer = linweiLoc === room
          const cls = isMe && isHer ? ' has-both' : isHer ? ' has-linwei' : isMe ? ' has-hero' : ''
          return h('div', { key: room, className: 'lw-room-cell' + cls },
            h('div', { className: 'lw-room-title' }, room),
            h('div', { className: 'lw-room-tags' },
              isMe ? h('span', { className: 'lw-rtag lw-rtag-me' }, '陈言') : null,
              isHer ? h('span', { className: 'lw-rtag lw-rtag-her' }, '林微') : null,
              !isMe && !isHer ? h('span', { className: 'lw-rtag lw-rtag-idle' }, '空闲') : null))
        }))
    }

    function OutfitTags({ text }) {
      const pieces = String(text || '').split(/[·、，,\/]/).map(s => s.trim()).filter(Boolean)
      const list = pieces.length ? pieces : ['未记录衣着']
      return h('div', { className: 'lw-outfit-tags' },
        list.map((piece, i) => h('span', { key: `o${i}`, className: 'lw-otag' }, piece)))
    }

    function computeAppointmentTiming(item) {
      if (item?.status === 'completed') {
        return { status: 'completed', label: '已完成' }
      }
      const status = item.timing || 'upcoming'
      return { status, label: { upcoming: '待办', due: item.time ? '已到点' : '当前时段', overdue: '已超时' }[status] }
    }

    // 与 appointments.mjs 的自然时段一致。明确凌晨时刻使用实际日历日，模糊深夜从当日 22 点起。
    const periodHour = { 清晨: 5, 上午: 8, 中午: 12, 下午: 14, 晚上: 18, 深夜: 22 }
    function scheduleMinute(item) {
      const clock = /^(\d{1,2}):(\d{2})$/.exec(item.time || '')
      return clock ? Number(clock[1]) * 60 + Number(clock[2]) : (periodHour[item.period] ?? 24) * 60
    }

    function scheduleDays(scenes, appointments) {
      const days = new Map()
      const seen = new Set()
      // 同一条记录同时出现在预告和约定中时保留约定的状态，不能只按时段去重。
      for (const [items, kind] of [[appointments, 'appointment'], [scenes, 'scene']]) {
        for (const item of items) {
          if (!item) continue
          const day = Number(item.day)
          const identity = JSON.stringify([day, scheduleMinute(item), item.title, item.location, [...(item.participants || [])].sort()])
          if ((item.id && seen.has(item.id)) || seen.has(identity)) continue
          if (item.id) seen.add(item.id)
          seen.add(identity)
          if (!days.has(day)) days.set(day, { day, weekday: '', rows: [] })
          const group = days.get(day)
          group.weekday ||= item.weekday
          group.rows.push({ ...item, kind })
        }
      }
      const groups = [...days.values()].sort((a, b) => a.day - b.day)
      for (const group of groups) group.rows.sort((a, b) => scheduleMinute(a) - scheduleMinute(b))
      return groups
    }

    function renderScheduleItemRow(item, idx) {
      const timing = item.kind === 'appointment' ? computeAppointmentTiming(item) : null
      const names = Array.isArray(item.participants) ? item.participants.join('、') : ''
      return h('li', { key: item.id || `sch_${idx}`, className: `lw-appt-item is-${timing?.status || 'scene'}` },
        h('div', { className: 'lw-appt-time' },
          item.time && scheduleMinute(item) < 300 ? '凌晨' : item.period,
          item.time && h('span', null, item.time)),
        h('div', { className: 'lw-appt-details' },
          h('div', { className: 'lw-appt-row' },
            h('span', { className: 'lw-appt-title' }, item.title),
            timing && h('span', { className: 'lw-appt-badges' },
              h('span', { className: 'lw-appt-src is-appointment' }, '约定'),
              h('span', { className: `lw-appt-badge is-${timing.status}` }, timing.label))),
          h('div', { className: 'lw-appt-meta' }, names || '参与者未记录', ' · ', item.location || '地点未定')))
    }

    function scheduleFlow(groups) {
      return groups.map(({ day, weekday, rows }) =>
        h('div', { key: day, className: 'lw-agenda-day' },
          h('div', { className: 'lw-agenda-date' }, `第${day}天 ${weekday || ''}`),
          h('ol', { className: 'lw-appt-list' }, rows.map(renderScheduleItemRow))))
    }

    function AppointmentList({ list = [], scenes = [], completedList = [] }) {
      const days = scheduleDays(scenes, list)
      const completed = scheduleDays([], completedList)
      return h(React.Fragment, null,
        scheduleFlow(days),
        !days.length && !completed.length && h('div', { className: 'lw-appt-empty' }, '暂无日程'),
        completed.length > 0 && h('details', { className: 'lw-appt-done-details' },
          h('summary', { className: 'lw-appt-done-summary' },
            h('span', null, `已完成（${completed.reduce((sum, group) => sum + group.rows.length, 0)} 项）`),
            h('span', { className: 'lw-card-sub' }, '展开 / 收起')),
          scheduleFlow(completed)))
    }

    const WECHAT_CAND_CACHE_MAX = 30
    const wechatCandidateCache = new Map()

    function buildWechatCandidateCacheKey({ gameId, turn, textVersion, messagesLength } = {}) {
      const g = String(gameId || '')
      const t = Number.isFinite(Number(turn)) ? Math.floor(Number(turn)) : 0
      const v = String(textVersion || '')
      const m = Math.max(0, Math.floor(Number(messagesLength) || 0))
      return `${g}::${t}::${v}::${m}`
    }

    function readWechatCandidateCache(key) {
      if (!key) return null
      const entry = wechatCandidateCache.get(key)
      if (!entry || !Array.isArray(entry.candidates) || entry.candidates.length === 0) return null
      return entry
    }

    function writeWechatCandidateCache(key, entry) {
      if (!key) return
      if (!entry || !Array.isArray(entry.candidates) || entry.candidates.length === 0) {
        wechatCandidateCache.delete(key)
        return
      }
      if (wechatCandidateCache.has(key)) wechatCandidateCache.delete(key)
      wechatCandidateCache.set(key, {
        candidates: entry.candidates,
        open: Boolean(entry.open),
        selectedIdx: Number.isInteger(entry.selectedIdx) ? entry.selectedIdx : -1,
      })
      while (wechatCandidateCache.size > WECHAT_CAND_CACHE_MAX) {
        const oldest = wechatCandidateCache.keys().next().value
        if (oldest === undefined) break
        wechatCandidateCache.delete(oldest)
      }
    }

    function clearWechatCandidateCache(key) {
      if (key === undefined) wechatCandidateCache.clear()
      else wechatCandidateCache.delete(key)
    }

    const CHAT_TEXTAREA_MAX_HEIGHT = 92
    const CMT_TEXTAREA_MAX_HEIGHT = 76

    function syncTextareaHeight(el, maxHeight = CHAT_TEXTAREA_MAX_HEIGHT) {
      if (!el || !el.style) return
      el.style.height = 'auto'
      const scrollH = Number(el.scrollHeight) || 0
      if (scrollH > 0) {
        const nextH = Math.min(maxHeight, scrollH)
        el.style.height = `${nextH}px`
        el.style.overflowY = scrollH > maxHeight ? 'auto' : 'hidden'
      } else {
        el.style.height = ''
        el.style.overflowY = 'hidden'
      }
    }

    // --- module: ui/status-tabs.js ---
    // 《同居女友（林微）· MVU》状态栏 4 个信息页签渲染器（概览 / 时空作息 / 关系周期 / 日程穿搭）

    function renderOverviewTab({
      ext,
      day,
      clock,
      heroLoc,
      linweiLoc,
      presence,
      tasks,
      doneCount,
      pendingAppointments, scenes,
      completedAppointments,
    }) {
      return h(React.Fragment, null,
        h('div', { className: 'lw-card' },
          h('div', { className: 'lw-card-hd' },
            h('span', null, '📅 日程与约定'),
            h('span', { className: 'lw-card-sub' }, pendingAppointments.length > 0 ? `${pendingAppointments.length} 项约定` : '随剧情变化')),
          h(AppointmentList, {
            list: pendingAppointments, scenes,
            completedList: completedAppointments,
          })),
        h('div', { className: 'lw-card' },
          h('div', { className: 'lw-card-hd' },
            h('span', null, '空间与在场'),
            h('span', { className: 'lw-card-sub' }, presence === '同处一室' ? '同处一室 · 可当面互动' : `${presence} · 非同室`)),
          h('div', { className: 'lw-ov-loc' },
            h('div', { className: 'lw-loc-box' },
              h('span', { className: 'lw-loc-who' }, '陈言（你）'),
              h('span', { className: 'lw-loc-name' }, heroLoc)),
            h('div', { className: 'lw-loc-box' },
              h('span', { className: 'lw-loc-who' }, '林微'),
              h('span', { className: 'lw-loc-name' }, linweiLoc)))),

        h('div', { className: 'lw-card' },
          h('div', { className: 'lw-card-hd' },
            h('span', null, '当前阶段任务'),
            h('span', { className: 'lw-card-sub' }, `${doneCount}/${tasks.length} 已达成`)),
          h(TaskList, { list: tasks }),
          h(OutfitTags, { text: ext.当前衣着简述 })))
    }

    function renderSpaceTab({
      day,
      clock,
      heroLoc,
      linweiLoc,
      presence,
      pendingAppointments, scenes,
      completedAppointments,
    }) {
      return h(React.Fragment, null,
        h('div', { className: 'lw-card' },
          h('div', { className: 'lw-card-hd' },
            h('span', null, '公寓与街区位置指示'),
            h('span', { className: 'lw-card-sub' }, presence)),
          h('div', { className: 'lw-zone-label' }, '公寓室内'),
          h(RoomGrid, { rooms: HOME_ROOMS, heroLoc, linweiLoc }),
          h('div', { className: 'lw-zone-label' }, '城市室外'),
          h(RoomGrid, { rooms: OUT_ROOMS, heroLoc, linweiLoc })),

        h('div', { className: 'lw-card' },
          h('div', { className: 'lw-card-hd' },
            h('span', null, '📅 日程与约定'),
            h('span', { className: 'lw-card-sub' }, pendingAppointments.length > 0 ? `${pendingAppointments.length} 项约定` : `第 ${day} 天 ${clock}`)),
          h(AppointmentList, {
            list: pendingAppointments, scenes,
            completedList: completedAppointments,
          })))
    }

    function renderRelationTab({ stageIdx, cap, tasks, cyclePhase, cycleDay, sensation, quietSensation }) {
      return h(React.Fragment, null,
        h('div', { className: 'lw-card' },
          h('div', { className: 'lw-card-hd' },
            h('span', null, '四阶段关系进程'),
            h('span', { className: 'lw-card-sub' }, `当前上限 ${cap} / 100`)),
          h('div', { className: 'lw-stage-track' },
            STAGES.map(st => {
              const cls = st.idx < stageIdx ? 'done' : st.idx === stageIdx ? 'current' : 'locked'
              return h('div', { key: st.idx, className: `lw-stage-node ${cls}` },
                h('div', { className: 'lw-stage-idx' }, `${st.idx < stageIdx ? '✓ ' : ''}阶段 ${st.idx}`),
                h('div', { className: 'lw-stage-name' }, st.name),
                h('div', { className: 'lw-stage-cap' }, `上限 ${st.cap}`))
            })),
          h(TaskList, { list: tasks })),

        h('div', { className: 'lw-card' },
          h('div', { className: 'lw-card-hd' },
            h('span', null, '28 天生理周期'),
            h('span', { className: 'lw-card-sub' }, `${cyclePhase} · 第 ${cycleDay}/28 天`)),
          h('div', { className: 'lw-cycle-legend' },
            CYCLE_PHASES.map(p => {
              const active = p.name === cyclePhase
              return h('div', {
                key: p.name,
                className: 'lw-cycle-item' + (active ? ' active' : ''),
                style: { '--phase-color': p.color },
              },
                h('span', null, p.name),
                h('span', { className: 'lw-cycle-days' }, p.days),
                active ? h('span', { className: 'lw-cycle-badge' }, `当前 · 第 ${cycleDay} 天`) : null)
            })),
          h('div', { className: 'lw-cycle-note' + (quietSensation ? ' quiet' : '') },
            quietSensation ? '当前处于平稳期，作息与状态如常。' : `体感提示：${sensation}`)))
    }

    function renderMemoryTab({ day, clock, ext, pendingAppointments, scenes, completedAppointments }) {
      return h(React.Fragment, null,
        h('div', { className: 'lw-card' },
          h('div', { className: 'lw-card-hd' },
            h('span', null, '📅 日程与约定'),
            h('span', { className: 'lw-card-sub' }, pendingAppointments.length > 0 ? `${pendingAppointments.length} 项约定` : `第 ${day} 天 ${clock}`)),
          h(AppointmentList, {
            list: pendingAppointments, scenes,
            completedList: completedAppointments,
          })),

        h('div', { className: 'lw-card' },
          h('div', { className: 'lw-card-hd' },
            h('span', null, '当前衣着'),
            h('span', { className: 'lw-card-sub' }, '跨日自动换装 / 剧情覆写')),
          h(OutfitTags, { text: ext.当前衣着简述 })))
    }

    // --- module: ui/phone-wechat.js ---
    // 《同居女友（林微）· MVU》随身手机：微信聊天、+ 抽屉、相册、候选项胶囊与自适应输入框

    function renderPhoneWechatView({
      status,
      context,
      notice,
      setNotice,
      listRef,
      messages,
      isLatest,
      candOpen,
      candLoading,
      candError,
      candidates,
      selectedCandIdx,
      hasCandidates,
      busy,
      chatDraft,
      setChatDraft,
      chatPhoto,
      setChatPhoto,
      chatInputRef,
      plusView,
      setPlusView,
      snapDraft,
      setSnapDraft,
      snapCaption,
      setSnapCaption,
      album,
      selectedAlbumId,
      setSelectedAlbumId,
      selectedAlbumItem,
      handleGenerateCandidates,
      setCandidateOpenState,
      handleToggleCandidates,
      handlePickCandidate,
      sendWechatPayload,
      handleSendWechat,
      handleAlbumSnapOnly,
    }) {
      const startSnap = () => {
        setSnapCaption(chatDraft)
        setPlusView('snap')
      }
      const preview = plusView === 'preview'
      const takePhoto = () => {
        if (!busy && snapDraft.trim()) setPlusView('preview')
      }
      const cancelSnap = () => {
        setSnapDraft('')
        setSnapCaption('')
        setPlusView('')
      }
      const camera = () => h('div', { className: 'lw-plus-drawer lw-camera' },
        h('div', { className: 'lw-drawer-hd' },
          h('span', null, preview ? '照片预览' : '随手拍'),
          h('button', { type: 'button', className: 'lw-drawer-back', disabled: busy, onClick: cancelSnap }, '取消')),
        preview
          ? h(React.Fragment, null,
              h(PolaroidPhotoCard, { photo: snapDraft.trim() }),
              h('textarea', {
                className: 'lw-chat-textarea', rows: 2, maxLength: 800,
                'aria-label': '照片配文', placeholder: '对林微说点什么（选填）',
                value: snapCaption, disabled: busy, onChange: e => setSnapCaption(e.target.value),
              }))
          : h('textarea', {
              className: 'lw-chat-textarea', rows: 3, maxLength: 200,
              'aria-label': '照片画面', placeholder: '描述画面，比如刚端上桌的番茄鸡蛋面',
              value: snapDraft, disabled: busy, onChange: e => setSnapDraft(e.target.value),
              onKeyDown: e => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent?.isComposing) {
                  e.preventDefault()
                  takePhoto()
                }
              },
            }),
        h('div', { className: 'lw-snap-actions' },
          h('button', {
            type: 'button', className: 'lw-appbar-btn', disabled: busy || (!preview && !snapDraft.trim()),
            onClick: preview ? () => setPlusView('snap') : handleAlbumSnapOnly,
          }, preview ? '重拍' : '仅存相册'),
          h('button', {
            type: 'button', className: 'lw-appbar-btn is-accent', disabled: busy || !snapDraft.trim(),
            onClick: preview ? () => sendWechatPayload(snapCaption, snapDraft) : takePhoto,
          }, preview ? '发送给林微' : '拍照预览')))
      return h('div', { className: 'lw-phone-body' },
        h('div', { className: 'lw-appbar' },
          h('div', { className: 'lw-appbar-title' },
            h('span', null, '林微'),
            h('span', { className: `lw-presence-pill ${status.cls}` }, h('span', { className: 'lw-dot' }), status.label))),

        notice
          ? h('div', { className: `lw-banner is-${notice.type}`, role: notice.type === 'err' ? 'alert' : 'status' },
              h('span', null, notice.text),
              h('button', { type: 'button', className: 'lw-banner-x', onClick: () => setNotice(null) }, '×'))
          : null,

        h('div', { className: 'lw-chat-list', ref: listRef },
          messages.length === 0
            ? h('div', { className: 'lw-empty' },
                '还没有微信聊天记录。',
                h('br'),
                '发一条微信，会在主对话里自然触发互动。')
            : messages.map(msg => {
                const self = msg.sender === 'chenyan'
                const hasPhoto = Boolean(msg.photo && String(msg.photo).trim())
                const hasText = Boolean((msg.text && String(msg.text).trim()) || msg.emoji)
                const unreadTag = self ? (msg.status === 'unread' ? '未读' : '已读') : ''
                return h('div', { key: msg.id, className: 'lw-msg-row ' + (self ? 'is-self' : 'is-other') },
                  h('span', { className: 'lw-avatar ' + (self ? 'is-chenyan' : 'is-linwei') }, self ? '陈' : '微'),
                  h('div', { className: 'lw-msg-col' + (hasPhoto ? ' has-photo' : '') },
                    hasPhoto ? h(PolaroidPhotoCard, { photo: msg.photo, variant: 'wechat' }) : null,
                    hasText ? h('div', { className: 'lw-bubble' }, msg.text, msg.emoji ? ` ${msg.emoji}` : '') : null,
                    unreadTag ? h('div', { className: 'lw-msg-foot' },
                      h('span', { className: msg.status === 'unread' ? 'lw-unread-tag' : '' }, unreadTag)) : null))
              })),

        isLatest
          ? (preview || plusView === 'snap' ? camera() : h(React.Fragment, null,
              candOpen
                ? h('div', { className: 'lw-cand-panel', role: 'region', 'aria-label': '微信候选项' },
                    h('div', { className: 'lw-cand-head' },
                      h('span', null, candLoading ? '✨ 正在生成微信候选项…' : '✨ 微信候选项（点击填入）'),
                      h('div', { className: 'lw-cand-ops' },
                        h('button', {
                          type: 'button',
                          className: 'lw-cand-mini-btn',
                          disabled: candLoading || busy,
                          onClick: handleGenerateCandidates,
                        }, '↻ 重新生成'),
                        h('button', {
                          type: 'button',
                          className: 'lw-cand-mini-btn',
                          onClick: () => setCandidateOpenState(false),
                        }, '收起'))),
                    candLoading
                      ? h('div', { className: 'lw-cand-state' }, '结合当前剧情与最近微信生成中…')
                      : candError
                        ? h('div', { className: 'lw-cand-state is-err' }, candError)
                        : h('div', { className: 'lw-cand-list' },
                            candidates.map((cand, idx) => h('div', { key: `cand-${idx}`, className: 'lw-cand-row' },
                              h('button', {
                                type: 'button',
                                className: 'lw-cand-pill' + (selectedCandIdx === idx ? ' is-selected' : ''),
                                disabled: busy,
                                title: '点击填入微信输入框',
                                onClick: () => handlePickCandidate(cand, idx),
                              },
                                cand.label ? h('span', { className: 'lw-cand-label' }, cand.label) : null,
                                h('span', { className: 'lw-cand-text' }, cand.text)),
                              h('button', {
                                type: 'button',
                                className: 'lw-cand-send',
                                disabled: busy,
                                title: '直接发送这条微信',
                                onClick: () => sendWechatPayload(cand.text, chatPhoto),
                              }, '↑')))))
                : null,
              h('div', { className: 'lw-emoji-bar' },
                h('div', { className: 'lw-emoji-strip' },
                  QUICK_EMOJIS.map(em => h('button', {
                    key: em, type: 'button', className: 'lw-emoji-btn', disabled: busy,
                    onClick: () => setChatDraft(prev => prev + em),
                  }, em))),
                h('button', {
                  type: 'button',
                  className: 'lw-cand-trigger' + (candOpen ? ' is-open' : '') + (hasCandidates ? ' has-cached' : ''),
                  disabled: busy || candLoading,
                  title: hasCandidates
                    ? (candOpen ? '收起已生成的微信候选项' : '展开已生成的微信候选项（不重新生成）')
                    : '结合当前剧情与微信记录生成 3 条口语回复',
                  onClick: handleToggleCandidates,
                }, candLoading
                  ? '✨ 生成中…'
                  : hasCandidates
                    ? `✨ 候选项 (${candidates.length}) ${candOpen ? '▴' : '▾'}`
                    : '✨ 生成候选项')),
              chatPhoto.trim()
                ? h('div', { className: 'lw-photo-chip' },
                    h('span', { className: 'lw-photo-chip-txt' }, `📷 已选照片：${chatPhoto.trim()}`),
                    h('button', {
                      type: 'button', className: 'lw-photo-clear', title: '移除已选照片',
                      onClick: () => setChatPhoto(''),
                    }, '×'))
                : null,
              h('div', { className: 'lw-composer' },
                h('textarea', {
                  ref: chatInputRef,
                  rows: 1,
                  className: 'lw-chat-textarea',
                  placeholder: chatPhoto.trim() ? '配一句文字（可选，直接点 ↑ 发图）…' : '发微信给林微…',
                  value: chatDraft, disabled: busy,
                  onChange: e => {
                    setChatDraft(e.target.value)
                    syncTextareaHeight(e.target, CHAT_TEXTAREA_MAX_HEIGHT)
                  },
                  onKeyDown: e => {
                    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !e.nativeEvent?.isComposing) {
                      e.preventDefault()
                      handleSendWechat()
                    }
                  },
                }),
                h('button', {
                  type: 'button',
                  className: 'lw-plus-btn' + (plusView ? ' is-open' : ''),
                  title: plusView ? '收起功能面板' : '随手拍 / 手机相册',
                  disabled: busy,
                  onClick: () => setPlusView(prev => (prev ? '' : 'menu')),
                }, '+'),
                h('button', {
                  type: 'button', className: 'lw-send-circle', title: '发送微信',
                  disabled: busy || (!chatDraft.trim() && !chatPhoto.trim()), onClick: handleSendWechat,
                }, '↑')),
              plusView
                ? h('div', { className: 'lw-plus-drawer' },
                    plusView === 'menu'
                      ? h('div', { className: 'lw-plus-grid' },
                          h('button', {
                            type: 'button', className: 'lw-plus-tile', disabled: busy,
                            onClick: startSnap,
                          },
                            h('span', { className: 'lw-plus-icon' }, '📷'),
                            h('span', null, '随手拍')),
                          h('button', {
                            type: 'button', className: 'lw-plus-tile', disabled: busy,
                            onClick: () => setPlusView('album'),
                          },
                            h('span', { className: 'lw-plus-icon' },
                              '🖼️',
                              album.length > 0 ? h('span', { className: 'lw-plus-count' }, String(album.length)) : null),
                            h('span', null, '相册')))
                      : h(React.Fragment, null,
                            h('div', { className: 'lw-drawer-hd' },
                              h('button', {
                                type: 'button', className: 'lw-drawer-back',
                                onClick: () => setPlusView('menu'),
                              }, `‹ 🖼️ 手机相册 (${album.length})`),
                              h('button', {
                                type: 'button', className: 'lw-appbar-btn',
                                onClick: startSnap,
                              }, '+ 拍一张')),
                            album.length === 0
                              ? h('div', { className: 'lw-empty', style: { margin: '2px 0', padding: '10px 8px' } }, '相册还是空的，点右上角「+ 拍一张」留住眼前画面吧。')
                              : h('div', { className: 'lw-album-grid' },
                                  album.map(item => h('button', {
                                    key: item.id,
                                    type: 'button',
                                    title: item.location ? `${item.location} · ${item.time}` : item.time,
                                    className: 'lw-album-item' + (selectedAlbumId === item.id ? ' is-selected' : ''),
                                    onClick: () => setSelectedAlbumId(prev => (prev === item.id ? '' : item.id)),
                                  },
                                    h('div', { className: 'lw-album-thumb' }, item.caption),
                                    h('div', { className: 'lw-album-meta' },
                                      h('span', { className: 'lw-album-src' }, item.source === 'linwei' ? '微' : '我'),
                                      h('span', null, item.time))))),
                            selectedAlbumItem
                              ? h('div', { className: 'lw-album-bar' },
                                  h('button', {
                                    type: 'button', className: 'lw-appbar-btn', disabled: busy,
                                    onClick: () => {
                                      setChatPhoto(selectedAlbumItem.caption)
                                      setSelectedAlbumId('')
                                      setPlusView('')
                                    },
                                  }, '挂为草稿配文'),
                                  h('button', {
                                    type: 'button', className: 'lw-appbar-btn is-accent', disabled: busy,
                                    onClick: () => sendWechatPayload(chatDraft, selectedAlbumItem.caption),
                                  }, '直接发送给林微'))
                              : null))
                : null))
          : h('div', { className: 'lw-readonly-note' }, '历史轮次快照 · 请在最新轮次发送消息'))
    }

    // --- module: ui/phone-moments.js ---
    // 《同居女友（林微）· MVU》随身手机：朋友圈列表、发动态、相册选图、评论与点赞

    function renderPhoneMomentsView({
      isLatest,
      posting,
      setPosting,
      notice,
      setNotice,
      busy,
      postText,
      setPostText,
      postPhoto,
      setPostPhoto,
      postLoc,
      setPostLoc,
      postSync,
      setPostSync,
      momentAlbumOpen,
      setMomentAlbumOpen,
      album,
      moments,
      commentTarget,
      setCommentTarget,
      commentText,
      setCommentText,
      commentSync,
      setCommentSync,
      commentInputRef,
      handlePostMoment,
      handleToggleLike,
      handleCommentMoment,
    }) {
      return h('div', { className: 'lw-phone-body' },
        h('div', { className: 'lw-appbar' },
          h('div', { className: 'lw-appbar-title' }, '朋友圈'),
          isLatest
            ? h('button', {
                type: 'button', className: 'lw-appbar-btn is-accent',
                onClick: () => setPosting(v => !v),
              }, posting ? '收起' : '＋ 发动态')
            : h('span', { style: { fontSize: 10.5, opacity: 0.6 } }, '历史快照')),

        notice
          ? h('div', { className: `lw-banner is-${notice.type}`, role: notice.type === 'err' ? 'alert' : 'status' },
              h('span', null, notice.text),
              h('button', { type: 'button', className: 'lw-banner-x', onClick: () => setNotice(null) }, '×'))
          : null,

        h('div', { className: 'lw-moments-scroll' },
          h('div', { className: 'lw-cover' },
            h('div', null,
              h('div', { className: 'lw-cover-name' }, '林微'),
              h('div', { className: 'lw-cover-bio' }, '把画架摆在落地窗边，等风也等光。')),
            h('span', { className: 'lw-avatar is-linwei', style: { width: 34, height: 34, fontSize: 14, borderRadius: 10 } }, '微')),

          isLatest && posting
            ? h('div', { className: 'lw-post-box' },
                h('textarea', {
                  className: 'lw-textarea', placeholder: '记录此刻想发的朋友圈（若填了配图画面可留空）…',
                  value: postText, disabled: busy, onChange: e => setPostText(e.target.value),
                }),
                h('input', {
                  type: 'text', className: 'lw-pill-input lw-photo-input', maxLength: 200,
                  placeholder: '📷 配图画面描述（可选，≤200 字，或点下方从相册选）',
                  value: postPhoto, disabled: busy, onChange: e => setPostPhoto(e.target.value),
                }),
                h('div', { className: 'lw-album-pick-row' },
                  h('button', {
                    type: 'button', className: 'lw-appbar-btn', disabled: busy,
                    onClick: () => setMomentAlbumOpen(v => !v),
                  }, momentAlbumOpen ? '收起相册' : `🖼️ 从相册选图 (${album.length})`),
                  postPhoto.trim()
                    ? h('button', {
                        type: 'button', className: 'lw-photo-clear',
                        onClick: () => setPostPhoto(''),
                      }, '清除配图')
                    : null),
                momentAlbumOpen
                  ? (album.length === 0
                      ? h('div', { className: 'lw-empty', style: { margin: 0, padding: '8px' } }, '相册暂无照片，可先在微信「+」里随手拍，或直接上方手写画面。')
                      : h('div', { className: 'lw-album-grid is-compact' },
                          album.map(item => h('button', {
                            key: item.id,
                            type: 'button',
                            className: 'lw-album-item' + (postPhoto.trim() === item.caption ? ' is-selected' : ''),
                            onClick: () => {
                              setPostPhoto(item.caption)
                              if (!postLoc.trim() && item.location) setPostLoc(item.location)
                              setMomentAlbumOpen(false)
                            },
                          },
                            h('div', { className: 'lw-album-thumb' }, item.caption),
                            h('div', { className: 'lw-album-meta' },
                              h('span', { className: 'lw-album-src' }, item.source === 'linwei' ? '微' : '我'),
                              h('span', null, item.time))))))
                  : null,
                h('input', {
                  type: 'text', className: 'lw-pill-input', placeholder: '可选定位（如 客厅沙发 / 街角咖啡馆）',
                  value: postLoc, disabled: busy, onChange: e => setPostLoc(e.target.value),
                }),
                h('div', { className: 'lw-post-foot' },
                  h('label', { className: 'lw-check' },
                    h('input', { type: 'checkbox', checked: postSync, onChange: e => setPostSync(e.target.checked) }),
                    '同步进主对话'),
                  h('button', {
                    type: 'button', className: 'lw-appbar-btn is-accent',
                    disabled: busy || (!postText.trim() && !postPhoto.trim()), onClick: handlePostMoment,
                  }, '发布')))
            : null,

          moments.length === 0
            ? h('div', { className: 'lw-empty' }, '朋友圈暂时还没有动态。')
            : moments.map(mom => {
                const isChenyan = mom.author === 'chenyan'
                const liked = Array.isArray(mom.likes) && mom.likes.includes('陈言')
                const commenting = commentTarget === mom.id
                return h('div', { key: mom.id, className: 'lw-moment-card' },
                  h('span', { className: 'lw-avatar ' + (isChenyan ? 'is-chenyan' : 'is-linwei') }, isChenyan ? '陈' : '微'),
                  h('div', { className: 'lw-moment-main' },
                    h('div', { className: 'lw-moment-head' },
                      h('span', { className: 'lw-moment-author' + (isChenyan ? ' is-chenyan' : '') }, mom.authorName || (isChenyan ? '陈言' : '林微')),
                      h('span', { className: 'lw-moment-time' }, mom.gameTime)),
                    mom.text ? h('div', { className: 'lw-moment-text' }, mom.text) : null,
                    mom.photo ? h(PolaroidPhotoCard, { photo: mom.photo, gameTime: mom.gameTime, location: mom.location, variant: 'moment' }) : null,
                    mom.location ? h('div', { className: 'lw-moment-loc' }, `📍 ${mom.location}`) : null,
                    isLatest
                      ? h('div', { className: 'lw-moment-ops' },
                          h('button', {
                            type: 'button', className: 'lw-op-btn' + (liked ? ' is-liked' : ''),
                            disabled: busy, onClick: () => handleToggleLike(mom.id),
                          }, liked ? `♥ 已赞 (${mom.likes.length})` : `♡ 赞${mom.likes.length ? ` (${mom.likes.length})` : ''}`),
                          h('button', {
                            type: 'button', className: 'lw-op-btn', disabled: busy,
                            onClick: () => { setCommentTarget(commenting ? '' : mom.id); setCommentText('') },
                          }, commenting ? '取消' : `评论${mom.comments.length ? ` (${mom.comments.length})` : ''}`))
                      : null,
                    (mom.likes.length > 0 || mom.comments.length > 0)
                      ? h('div', { className: 'lw-social-box' },
                          mom.likes.length > 0 ? h('div', { className: 'lw-likes-line' }, `♥ ${mom.likes.join('、')}`) : null,
                          mom.comments.map(cmt => h('div', { key: cmt.id },
                            h('span', { className: 'lw-cmt-author' }, `${cmt.authorName}：`),
                            h('span', null, cmt.text),
                            h('span', { className: 'lw-cmt-time' }, cmt.gameTime))))
                      : null,
                    isLatest && commenting
                      ? h('div', { className: 'lw-cmt-form' },
                          h('div', { className: 'lw-cmt-row' },
                            h('textarea', {
                              ref: commentInputRef,
                              rows: 1,
                              className: 'lw-chat-textarea lw-cmt-textarea',
                              placeholder: '写一条评论…',
                              value: commentText, disabled: busy,
                              onChange: e => {
                                setCommentText(e.target.value)
                                syncTextareaHeight(e.target, CMT_TEXTAREA_MAX_HEIGHT)
                              },
                              onKeyDown: e => {
                                if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !e.nativeEvent?.isComposing) {
                                  e.preventDefault()
                                  handleCommentMoment(mom.id)
                                }
                              },
                            }),
                            h('button', {
                              type: 'button', className: 'lw-appbar-btn is-accent',
                              disabled: busy || !commentText.trim(), onClick: () => handleCommentMoment(mom.id),
                            }, '发')),
                          h('label', { className: 'lw-check' },
                            h('input', { type: 'checkbox', checked: commentSync, onChange: e => setCommentSync(e.target.checked) }),
                            '带入主对话互动'))
                      : null))
              })))
    }

    // --- module: ui/inline-cards.js ---
    // 《同居女友（林微）· MVU》正文就地内嵌媒体卡片（微信 / 朋友圈）

    function InlineWechatMediaCard({ item }) {
      const data = item && typeof item.data === 'object' ? item.data : {}
      const isPlayer = data.sender === 'player' || data.sender === 'chenyan'
      const senderKey = isPlayer ? 'player' : 'linwei'
      const defaultName = isPlayer ? '陈言' : '林微'
      const senderName = String(data.senderName || defaultName).trim() || defaultName
      const text = String(data.text || '').trim()
      const photo = String(data.photo || '').trim()
      const emoji = String(data.emoji || '').trim()
      const displayText = text
        ? (emoji && !text.includes(emoji) ? `${text} ${emoji}` : text)
        : emoji
      if (!displayText && !photo) return null
      return h('div', {
        className:
          'lw-inline-card lw-inline-wechat ' +
          (isPlayer ? 'is-player' : 'is-linwei') +
          (item?.streaming ? ' is-streaming' : ''),
        'data-sender': senderKey,
        role: 'group',
        'aria-label': `${senderName}的微信消息`,
      },
        h('div', { className: 'lw-inline-hd' },
          h('span', { className: 'lw-inline-badge ' + (isPlayer ? 'is-player' : 'is-linwei') },
            h('span', { className: 'lw-inline-dot is-wechat ' + (isPlayer ? 'is-player' : 'is-linwei'), 'aria-hidden': true }),
            h('span', null, `${senderName} · 微信`))),
        h('div', { className: 'lw-inline-body' },
          photo
            ? h('div', { className: 'lw-inline-polaroid' },
                h(PolaroidPhotoCard, { photo, variant: 'wechat' }))
            : null,
          displayText ? h('div', { className: 'lw-inline-text' }, displayText) : null))
    }

    function InlineMomentMediaCard({ item }) {
      const data = item && typeof item.data === 'object' ? item.data : {}
      const action = String(data.action || 'post')
      const isPlayer =
        data.sender === 'player' ||
        data.sender === 'chenyan' ||
        data.actor === 'player' ||
        data.actor === 'chenyan'
      const senderKey = isPlayer ? 'player' : 'linwei'
      const defaultName = isPlayer ? '陈言' : '林微'
      const actorName = String(data.actorName || data.senderName || defaultName).trim() || defaultName
      const text = String(data.text || '').trim()
      const photo = String(data.photo || '').trim()
      const location = String(data.location || '').trim()
      const momentAuthorName = String(data.momentAuthorName || '').trim()
      const momentText = String(data.momentText || '').trim()
      const gameTime = String(data.gameTime || '').trim()
      const actionLabel = action === 'comment'
        ? '朋友圈评论'
        : action === 'like'
          ? '朋友圈点赞'
          : '朋友圈'
      if (action === 'post' && !text && !photo) return null
      if (action === 'comment' && !text) return null
      return h('div', {
        className:
          'lw-inline-card lw-inline-moment ' +
          (isPlayer ? 'is-player' : 'is-linwei') +
          (item?.streaming ? ' is-streaming' : ''),
        'data-sender': senderKey,
        role: 'group',
        'aria-label': `${actorName}的${actionLabel}`,
      },
        h('div', { className: 'lw-inline-hd' },
          h('span', { className: 'lw-inline-badge ' + (isPlayer ? 'is-player' : 'is-linwei') },
            h('span', { className: 'lw-inline-dot is-moment ' + (isPlayer ? 'is-player' : 'is-linwei'), 'aria-hidden': true }),
            h('span', null, `${actorName} · ${actionLabel}`)),
          gameTime ? h('span', { className: 'lw-inline-time' }, gameTime) : null),
        h('div', { className: 'lw-inline-body' },
          action === 'like'
            ? h(React.Fragment, null,
                h('div', { className: 'lw-inline-text' },
                  `赞了${momentAuthorName ? ` ${momentAuthorName} 的` : ''}朋友圈动态`),
                momentText ? h('div', { className: 'lw-inline-quote' }, momentText) : null)
            : action === 'comment'
              ? h(React.Fragment, null,
                  momentText
                    ? h('div', { className: 'lw-inline-quote' },
                        `${momentAuthorName ? `${momentAuthorName}：` : ''}${momentText}`)
                    : null,
                  h('div', { className: 'lw-inline-text' }, text))
              : h(React.Fragment, null,
                  text ? h('div', { className: 'lw-inline-text' }, text) : null,
                  photo
                    ? h('div', { className: 'lw-inline-polaroid' },
                        h(PolaroidPhotoCard, { photo, gameTime, location, variant: 'moment' }))
                    : null,
                  !photo && location ? h('div', { className: 'lw-inline-loc' }, `📍 ${location}`) : null)))
    }

    // --- module: ui/economy.js ---
    function tradeInput(raw, decimals, label) {
      const match = /^(\d*)(?:\.(\d*))?$/.exec(raw)
      if (!match || !/\d/.test(raw)) throw Error('请输入正数' + label)
      const fraction = match[2] || ''
      if (fraction.length > decimals) throw Error(label + '最多' + (decimals === 2 ? '两' : '四') + '位小数')
      return safe(Number(match[1] + fraction.padEnd(decimals, '0')))
    }

    function StockChart({ name, prices, range, stat, records, tone }) {
      const chart = useRef(null)
      const [width, setWidth] = useState(240)
      useEffect(() => {
        const element = chart.current
        const measure = () => setWidth(element.clientWidth || 240)
        measure()
        if (typeof ResizeObserver !== 'function') return
        const observer = new ResizeObserver(measure)
        observer.observe(element)
        return () => observer.disconnect()
      }, [])

      // 行情样本覆盖 market.mjs 中同样的滚动区间，首尾都含在内。
      const [span, period] = [[1440, '过去24小时'], [10080, '过去7天'], [43200, '过去30天']][range]
      const now = stat.时空.累计天数 * 1440 + startMinute(stat)
      const start = now - span
      const fills = records.flatMap(record => {
        const { day, clock, price, side } = record
        if (!Number.isInteger(day) || !/^\d{1,2}:[0-5]\d$/.test(clock) ||
            !Number.isSafeInteger(price) || price <= 0 || (side !== 'buy' && side !== 'sell')) return []
        const [hour, minute] = clock.split(':').map(Number)
        const elapsed = day * 1440 + hour * 60 + minute - start
        return hour < 24 && elapsed >= 0 && elapsed <= span ? [{ ...record, elapsed }] : []
      }).sort((a, b) => a.elapsed - b.elapsed)

      // 用实际成交价补足采样间的折线节点，成交点与折线使用同一坐标比例。
      const samples = prices.map((price, i) => ({ price, elapsed: i * span / (prices.length - 1) }))
      const points = [...samples, ...fills].sort((a, b) => a.elapsed - b.elapsed)
      const values = points.map(point => point.price)
      const low = Math.min(...values), high = Math.max(...values)
      const hasSells = fills.some(fill => fill.side === 'sell')
      const hasBuys = fills.some(fill => fill.side === 'buy')
      const top = hasSells ? 24 : 5
      const bottom = top + 56
      const height = bottom + (hasBuys ? 24 : 5)
      const x = elapsed => 5 + elapsed / span * (width - 10)
      const y = price => high === low ? top + 28 : bottom - (price - low) / (high - low) * 56
      const line = points.map(point => [x(point.elapsed), y(point.price)].join(',')).join(' ')
      const marker = (side, label, labelY) => {
        const groups = []
        for (const fill of fills.filter(fill => fill.side === side)) {
          const cx = Math.min(width - 18, Math.max(18, x(fill.elapsed)))
          const last = groups.at(-1)
          if (last && cx - last.x < 36) last.fills.push(fill)
          else groups.push({ x: cx, fills: [fill] })
        }
        const buy = side === 'buy'
        const edge = labelY + (buy ? 0 : 16)
        return groups.map(({ x: cx, fills: trades }) => {
          const grouped = trades.length > 1
          const badgeWidth = grouped ? 34 : 16
          return h('g', { key: cx, className: 'lw-chart-fill lw-chart-' + side },
            h('title', null, trades.map(trade =>
              label + ' · 第' + trade.day + '天 ' + trade.clock + ' · ' + yuan(trade.price) + '/股').join('\n')),
            trades.map((trade, i) => h('line', { key: i, x1: cx, y1: edge, x2: x(trade.elapsed), y2: y(trade.price) })),
            trades.map((trade, i) => h('circle', { key: i, cx: x(trade.elapsed), cy: y(trade.price), r: 2.8 })),
            h('path', { d: `M${cx - 3} ${edge}h6l-3 ${buy ? -4 : 4}Z` }),
            h('rect', { x: cx - badgeWidth / 2, y: labelY, width: badgeWidth, height: 16, rx: 4 }),
            h('text', { x: cx, y: labelY + 12, textAnchor: 'middle' }, label + (grouped ? '×' + trades.length : '')))
        })
      }
      return h(React.Fragment, null,
        h('svg', { ref: chart, viewBox: `0 0 ${width} ${height}`, role: 'img',
          'aria-label': name + '股价走势' + (fills.length ? '，标记 ' + fills.length + ' 笔成交' : ''),
          style: tone(prices.at(-1) - prices[0]) },
          h('polygon', { points: `5,${bottom} ${line} ${width - 5},${bottom}`, fill: 'currentColor', opacity: .1 }),
          h('polyline', { points: line, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6,
            strokeLinejoin: 'round' }),
          marker('sell', '卖', 1), marker('buy', '买', height - 17)),
        h('div', { className: 'lw-totals' }, h('span', null, '低 ' + yuan(low)),
          h('span', null, period), h('span', null, '高 ' + yuan(high))))
    }

    function EconomyTab({ cache = {}, pendingAppointments = [], ui, gameId, payload, kind, isLatest, turnBusy }) {
      function useDraft(key, initial, store = cache) {
        const [value, update] = useState(store[key] ?? initial)
        return [value, next => { store[key] = next; update(next) }]
      }
      const shop = kind === 'shop'
      const stat = payload.statData
      const wallet = stat.经济 || legacyWallet
      const [quantities, setQuantities] = useDraft('quantities', products.map(() => 0))
      const [ids, setIds] = useState([])
      const [hours, setHours] = useState(0)
      const [status, setStatus] = useState('')
      const [error, setError] = useState('')
      const pending = useRef(false)
      const request = useRef(cache.requests?.[kind] || null)
      const recordIndex = record => record?.coin ?? payload.quotes?.findIndex(q =>
        q.name === record?.name || (q.legacyName && q.legacyName === record?.name))
      const [marketView, setMarketView] = useDraft('view', { page: 'watchlist', coin: null }, cache.market)
      const { page, coin } = marketView
      const [side, tradeSide] = useDraft('side', 'buy')
      const [range, setRange] = useDraft('range', 0)
      const [order, setOrder] = useDraft('order', null)
      const gifting = kind === 'gift'
      const [product, selectProduct] = useState(-1)
      const [count, setCount] = useState(1)
      const [note, setNote] = useState('')
      const quotes = payload.quotes
      const trading = kind === 'trade'
      if (trading && !quotes?.length) return h('div', null, '等待行情初始化…')
      const buy = side === 'buy'
      const selected = trading ? quotes[coin] : null
      const heldLots = wallet.交易?.positions?.[coin]?.lots || 0
      const orderKey = selected && [coin, side, selected.price, stat.时空.累计天数, stat.时空.当前时间,
        buy ? wallet.余额分 : heldLots].join('/')
      const input = order?.key === orderKey ? order : null
      const draft = gifting ? {kind,product,count,note} : trading ? { kind, coin, lots: 0, side, price: selected?.price } : shop ? { kind, quantities } : { kind, ids, hours }
      let quote, warning, total
      try {
        if (!trading) {
          quote = gifting ? giftQuote(stat,draft) : quoteEconomy(stat, draft)
        } else if (input?.raw) {
          if (!buy && !heldLots) throw Error('暂无可卖持仓')
          if (input.field === 'cash') {
            const cents = tradeInput(input.raw, 2, '金额')
            if (buy && cents > wallet.余额分) throw Error('超过可用资金 ' + yuan(wallet.余额分))
            if (!buy && !cents) throw Error('目标到账至少 ¥0.01')
            draft.lots = buy ? buyPortion(cents, selected.price, 4) : sellForAmount(cents, selected.price, heldLots)
          } else {
            draft.lots = tradeInput(input.raw, buy ? 2 : 4, '股数') * (buy ? buyStep : 1)
          }
          if (buy && draft.lots < minimumBuy(selected.price))
            throw Error('至少买入 ' + units(minimumBuy(selected.price)) + ' 股，成交额须满 ¥1')
          if (!draft.lots) throw Error('卖出不足一分，请增加数量或选择全卖')
          total = tradeAmount(draft.lots, selected.price, buy)
          if (!buy && draft.lots === heldLots && !total) draft.clearDust = true
          quote = quoteTrade(stat, draft, quotes)
        }
      } catch (err) {
        warning = err.message
      }
      const staged = shop || trading
      const canAct = staged ? typeof ui.stageAction === 'function' : typeof ui.submitAction === 'function'
      const locked = turnBusy || !isLatest || !!status || !canAct
      const button = (label, onClick, options = {}) => h('button', {
        type: 'button', onClick, disabled: locked, ...options,
      }, label)
      const toggle = id => {
        setHours(0)
        setIds(ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id])
      }
      const change = (i, step) => setQuantities(quantities.map((n, j) => j === i ? n + step : n))
      const clear = () => {
        if (shop) setQuantities(products.map(() => 0))
        setIds([])
        setHours(0)
        setError('')
      }
      const confirm = async () => {
        if (pending.current || locked || !quote || (!quote.delta && !gifting && !draft.clearDust) || quote.balance < 0) return
        pending.current = true
        setStatus(staged ? '正在加入…' : '正在提交…')
        setError('')
        try {
          const key = JSON.stringify(staged ? [draft, payload.turn, payload.textVersion || null] : draft)
          if (request.current?.key !== key) request.current = { key, id: Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-') }
          cache.requests ||= {}
          cache.requests[kind] = request.current
          const action = {
            gameId, name: economyAction, requestId: request.current.id,
            payload: {
              ...draft, turn: payload.turn, textVersion: payload.textVersion || null,
              day: stat.时空.累计天数, clock: stat.时空.当前时间, balance: wallet.余额分,
            },
          }
          if (staged) {
            const label = shop
              ? '网购 · ' + quote.items.map(({ name, count }) => name + '×' + count).join('、') + ' · 实付 ' + yuan(-quote.delta)
              : (draft.clearDust ? '零到账清仓 ' : buy ? '买入 ' : '卖出 ') + selected.name +
                ' · ' + units(draft.lots) + ' 股 × ' + yuan(draft.price) + ' · ' +
                (buy ? '实付 ' : '到账 ') + yuan(Math.abs(quote.delta))
            if (shop) {
              action.details = quote.items.map(({ name, cents, count }) =>
                name + ' ' + yuan(cents) + ' × ' + count + ' = ' + yuan(cents * count)).join('、') + ' · ' + arrivalLabel(quote.shipments[0])
            }
            if (!ui.stageAction({ ...action, label })) throw Error(shop ? '购物单未加入输入框' : '交易单未加入输入框')
            pending.current = false
            setStatus('')
            return
          }
          const result = await ui.submitAction(action)
          if (!result?.ok) throw Error('提交未确认，请检查正文')
          setStatus('已提交，等待结算')
        } catch (err) {
          pending.current = false
          setError(err.message || '提交失败')
          setStatus('')
        }
      }
      if (gifting) {
        const book = wallet.物品
        const owned = products.map(([name]) => book?.owned[name] || 0)
        return h('div', {className:'lw-econ lw-items'},
          turnBusy && h('div',{role:'status'},'本轮结算中，以下为上轮物品'),
          ...(turnBusy ? [] : book?.feedback || []).map((msg,i) => h('b',{key:i,role:'status'},msg)),
          h('strong',null,'待收货'),
          ...(book?.pending.length ? book.pending.map((i,k) => h('div',{key:'p'+k}, i.name+' × '+i.count+' · '+arrivalLabel(i))) : ['暂无订单']),
          h('strong',null,'我拥有的物品'),
          !owned.some(Boolean) && '暂无物品，可前往网购',
          ...products.map(([name],i) => owned[i] ? button(name+' × '+owned[i], () => {
            selectProduct(i); setCount(1); setError('')
          },{key:name,'aria-pressed':product===i}) : null),
          product >= 0 && h('div',{className:'lw-checkout'},
            h('div',{className:'lw-product'}, h('span',null,'送林微 · '+products[product][0]),h('span',null,'数量'),
              button('−',()=>setCount(count-1),{disabled:locked || count<=1}),h('b',null,count),
              button('+',()=>setCount(count+1),{disabled:locked || count>=owned[product]})),
            h('input',{value:note,disabled:locked,placeholder:'附言（可选）',maxLength:100,onChange:e=>setNote(e.target.value)}),
            h('span',null,'当面递出，林微收下后才扣除'),
            (error || warning) && h('div',{role:'alert'},error || warning),
            button(status || (turnBusy ? '等待本轮结算' : '确认赠送林微'),confirm,{className:'lw-confirm',disabled:locked || !quote})),
          h('strong',null,'林微已收下'),
          products.flatMap(([name]) => book?.given[name] ? [name+' × '+book.given[name]] : []).join('、') || '暂无')
      }
      if (trading) {
        const choose = (value, current, update) => {
          if (value === current) return
          update(value)
          setOrder(null)
          setError('')
        }
        const { positions, value, profit, today } = portfolio(stat, quotes)
        const records = wallet.交易?.records || []
        const tone = n => n ? { color: n < 0 ? 'var(--rose)' : 'var(--emerald)' } : undefined
        const signedMoney = cents => (cents > 0 ? '+' : '') + yuan(cents)
        const percent = (change, base) => base
          ? (change > 0 ? '+' : '') + (change / base * 100).toFixed(2) + '%'
          : '—'
        const row = (...children) => h('div', { className: 'lw-totals' }, children.map((text,i) => h('span', { key:i }, text)))
        const metric = (label, amount, style) => h('span', { className: 'lw-market-metric' },
          h('span', null, label), h('strong', { style }, amount))
        const changeLabel = ({ price, open }) => h('span', { className: 'lw-market-change', style: tone(price - open) },
          h('strong', null, percent(price - open, open)), h('span', null, signedMoney(price - open)))
        const positionMetrics = (i, showPrice = false) => {
          const { lots, cost } = positions[i]
          const price = quotes[i].price
          const marketValue = valueOfLots(lots, price)
          const floating = marketValue - cost
          const averageCost = lots ? Number((BigInt(cost) * BigInt(scale) + BigInt(lots) / 2n) / BigInt(lots)) : null
          return h('span', { className: 'lw-market-metrics' },
            metric('持股数', units(lots) + ' 股'),
            showPrice && metric('现价', yuan(price)),
            metric('成本均价', lots ? yuan(averageCost) : '—'),
            metric('总成本', yuan(cost)),
            metric('市值', yuan(marketValue)),
            metric('浮动盈亏', signedMoney(floating), tone(floating)),
            metric('持仓收益率', percent(floating, cost), tone(floating)))
        }
        const navigate = (e, nextPage, nextCoin = null) => {
          setError('')
          setMarketView({ page: nextPage, coin: nextCoin })
          e.currentTarget.closest('.lw-market')?.querySelector('nav')?.scrollIntoView?.({ block: 'nearest' })
        }
        const watchlist = () => h('section', { className: 'lw-market-list', 'aria-label': '自选股' },
          row('现价与较零点涨跌', stat.时空.当前时间),
          ...quotes.map((item, i) => button([
            h('span', { key: 'name', className: 'lw-stock-name' }, h('strong', null, item.name),
              positions[i].lots > 0 && h('small', null, '持仓')),
            h('strong', { key: 'price' }, yuan(item.price)),
            h('span', { key: 'change' }, changeLabel(item)),
            h('span', { key: 'arrow', 'aria-hidden': true }, '›'),
          ], e => navigate(e, 'watchlist', i), { key: i, className: 'lw-quote-row', disabled: false })),
          h('small', null, '全天可交易 · 支持小数股 · 次轮可卖'))
        const holdings = () => {
          const heldStocks = positions.flatMap(({ lots }, i) => lots > 0 ? [i] : [])
          return h('section', { className: 'lw-market-list', 'aria-label': '我的持仓' },
            h('div', { className: 'lw-market-card lw-market-assets' },
              metric('总资产', yuan(value + wallet.余额分)),
              h('div', { className: 'lw-market-metrics' },
                metric('可用资金', yuan(wallet.余额分)),
                metric('持仓市值', yuan(value)),
                metric('今日盈亏', signedMoney(today), tone(today)),
                metric('累计盈亏（含已实现）', signedMoney(profit), tone(profit)))),
            heldStocks.length ? heldStocks.map(i => button([
              h('span', { key: 'name', className: 'lw-position-heading' },
                h('strong', null, quotes[i].name), h('span', null, '详情与交易 ›')),
              h('span', { key: 'metrics' }, positionMetrics(i, true)),
            ], e => navigate(e, 'holdings', i), { key: i, className: 'lw-position-row', disabled: false }))
              : h('p', { className: 'lw-market-empty' }, '暂无持仓。可在自选中选择股票买入。'))
        }
        const detail = () => {
          const held = positions[coin]
          const minimum = units(minimumBuy(selected.price))
          const group = (labels, active, change, disabled = !!status) => h('div', { className: 'lw-shifts' },
            labels.map((label,i) => button(label, () => change(i), { key: i, disabled, 'aria-pressed': active === i })))
          const edit = (field, raw, portion = -1) => {
            setOrder({ key: orderKey, field, raw, portion })
            setError('')
          }
          const portion = i => {
            const quantity = buy ? buyPortion(wallet.余额分, selected.price, i+1) : Math.floor(held.lots * (i+1) / 4)
            edit('lots', units(quantity), i)
          }
          const field = (key, label, unit, computed) => h('label', { className: 'lw-order-field' },
            h('span', null, label),
            h('input', { inputMode: 'decimal', autoComplete: 'off', 'aria-label': label, placeholder: '0',
              value: input?.field === key ? input.raw : computed, disabled: locked || (!buy && !heldLots),
              onChange: e => edit(key, e.target.value) }),
            h('span', { 'aria-hidden': true }, unit))
          return h('section', { className: 'lw-market-list', 'aria-label': selected.name + '详情' },
            button('‹ 返回' + (page === 'holdings' ? '持仓' : '自选'), e => navigate(e, page),
              { className: 'lw-market-back', disabled: false }),
            h('div', { className: 'lw-market-card lw-market-stock' },
              h('h3', null, selected.name),
              h('div', { className: 'lw-position-heading' },
                metric('现价', yuan(selected.price)),
                h('div', { className: 'lw-market-change' }, h('span', null, '较零点'), changeLabel(selected))),
              positionMetrics(coin)),
            h('section', { className: 'lw-order', 'aria-label': '股票下单' },
              group(['买入','卖出'], buy ? 0 : 1, i => choose(i ? 'sell' : 'buy', side, tradeSide)),
              row(buy ? '可用资金 ' + yuan(wallet.余额分) : '可卖 ' + units(heldLots) + ' 股',
                buy ? '最低 ' + minimum + ' 股 · 满 ¥1' : '最多四位小数'),
              h('div', { className: 'lw-order-fields' },
                field('lots', '交易股数', '股', draft.lots ? units(draft.lots) : ''),
                field('cash', buy ? '买入预算' : '目标到账', '元', total === undefined ? '' : (total / 100).toFixed(2))),
              group(['25%','50%','75%',buy ? '全部' : '全卖'], input?.portion ?? -1, portion, locked || (!buy && !heldLots)),
              h('div', { className: 'lw-order-total', 'aria-live': 'polite' },
                h('span', null, buy ? '预计实付' : '预计到账'),
                h('strong', null, quote ? yuan(Math.abs(quote.delta)) : '—')),
              quote && row('成交后余额 ' + yuan(quote.balance), '余 ' + units(quote.position.lots) + ' 股 · 即时成交'),
              draft.clearDust && h('div', { role: 'alert' }, '整仓不足一分，清理后到账 ¥0，持仓归零'),
              (!canAct || (input && error) || warning || (!buy && !heldLots)) &&
                h('div', { role: 'alert' }, !canAct ? '更新酒馆后可将交易加入输入框' : (input && error) || warning || '暂无可卖持仓'),
              button(status || (turnBusy ? '等待本轮结算' : draft.clearDust ? '将零到账清仓加入输入框' : '将' + (buy?'买入':'卖出') + '单加入输入框'), confirm,
                { className: 'lw-confirm', disabled: locked || !quote })),
            row(selected.name, selected.profile),
            group(['分时','近7日','30日'], range, setRange),
            h(StockChart, { name: selected.name, prices: selected.series[range], range, stat, tone,
              records: records.filter(record => recordIndex(record) === coin) }))
        }
        return h('div', { className: 'lw-econ lw-market' },
          h('nav', { className: 'lw-shifts', 'aria-label': '股市页面' },
            button('自选', e => navigate(e, 'watchlist'), { disabled: false, 'aria-pressed': !selected && page === 'watchlist' }),
            button('持仓', e => navigate(e, 'holdings'), { disabled: false, 'aria-pressed': !selected && page === 'holdings' })),
          turnBusy && h('div', { role: 'status' }, '本轮结算中，暂显示上轮账本'),
          selected ? detail() : page === 'holdings' ? holdings() : watchlist(),
          h('details', null, h('summary', null, '成交记录 · 最近 50 笔'),
            !records.length && h('div', { className: 'lw-fill' }, '暂无成交'),
            ...records.map((r,i) => h('div', { key:i, className:'lw-fill' },
              row('第'+r.day+'天 '+r.clock, (r.side==='buy'?'买入':'卖出')+(quotes[recordIndex(r)]?.name || r.name)),
              row(units(r.lots)+' 股 × '+yuan(r.price), yuan(r.delta))))))
      }
      const batch = deliveryBatch(stat)
      const deadline = stat.时空.累计天数 * 1440 + startMinute(stat) + quote.minutes
      const risk = pendingAppointments.find(item => item.status !== 'completed' && item.timing !== 'overdue' &&
        item.time && item.day * 1440 + scheduleMinute(item) <= deadline)
      return h('div', { className: 'lw-econ' },
        h('div', { className: 'lw-cash' },
          h('div', null, '可用余额', h('strong', null, yuan(wallet.余额分))),
          h('div', null, '今日 ' + wallet.今日完成单数 + ' 单 · ' + yuan(wallet.今日收入分),
            h('div', null, '累计收入 ' + yuan(wallet.累计收入分)))),
        shop ? products.map(([name, cents], i) =>
          h('div', { className: 'lw-product', key: name },
            h('span', null, name), h('b', null, yuan(cents)),
            button('−', () => change(i, -1), { 'aria-label': '减少' + name, disabled: locked || !quantities[i] }),
            h('span', null, quantities[i]),
            button('+', () => change(i, 1), { 'aria-label': '增加' + name, disabled: locked || quantities[i] >= 99 })))
          : h('div', { className: 'lw-routes' },
            h('div', null, h('strong', null, '送外卖'), ' · 骑手接单赚配送费'),
            h('div', null, '自选配送单（可多选）', batch[0].peak && h('b', null, ' 高峰每单 +¥3')),
            ...batch.map(o => button([
              h('span', { key: 'route' }, o.merchant + ' → ' + o.destination),
              h('b', { key: 'price' }, '+' + yuan(o.cents)),
              h('small', { key: 'time' }, (o.km10 / 10).toFixed(1) + ' km · ' + o.minutes + ' 分钟'),
            ], () => toggle(o.id), { key: o.id, className: 'lw-route', 'aria-pressed': ids.includes(o.id) })),
            h('div', null, '或连续跑单 · 每小时 3 单'),
            h('div', { className: 'lw-shifts' }, ...[1, 2, 4].map(n => button(n + ' 小时', () => {
              setIds([])
              setHours(hours === n ? 0 : n)
            }, { key: n, 'aria-pressed': hours === n })))),
        h('div', { className: 'lw-checkout' },
          h('div', { className: 'lw-totals' },
            shop ? '合计 ' + yuan(-quote.delta) : quote.orders.length + ' 单 · ' + quote.minutes + ' 分钟',
            h('b', null, shop ? '预计余额 ' + yuan(quote.balance) : '预计收入 ' + yuan(quote.delta))),
          shop && h('div', null, '所有商品在游戏次日自动收入背包'),
          !shop && quote.minutes > 0 && h('div', null, '预计第' + quote.endDay + '天 ' + quote.endTime + ' 送达 ' + quote.destination),
          !shop && quote.minutes > 0 && risk && h('div', { role:'status' }, '可能错过 ' + risk.time + ' 的约定：' + risk.title),
          error || quote.balance < 0 || !canAct ? h('div', { role: 'alert' },
            !canAct ? '请更新酒馆后刷新页面' : quote.balance < 0 ? '余额不足' : error) : null,
          h('div', { className: 'lw-shifts' },
            button('清空', clear, { disabled: locked || !quote.delta }),
            button(status || (turnBusy ? '等待本轮结算' : shop ? '将购物单加入输入框' : '确认接单'), confirm, {
              className: 'lw-confirm', disabled: locked || !quote || (!quote.delta && !gifting && !draft.clearDust) || quote.balance < 0,
            }))))
    }

    // --- module: ui/entry.js ---
    // 《同居女友（林微）· MVU》主面板、随身手机外壳与 registerStatusSection / registerMediaRenderer 装配入口

    function SlenderPhone({ ui, gameId, phone, context, isLatest, turn, textVersion, onUpdate }) {
      const [app, setApp] = useState('wechat')
      const [busy, setBusy] = useState(false)
      const [notice, setNotice] = useState(null)

      const messages = Array.isArray(phone?.messages) ? phone.messages : []
      const candCacheKey = buildWechatCandidateCacheKey({
        gameId,
        turn,
        textVersion,
        messagesLength: messages.length,
      })
      const initialCached = readWechatCandidateCache(candCacheKey)

      const [chatDraft, setChatDraft] = useState('')
      const [chatPhoto, setChatPhoto] = useState('')
      const [plusView, setPlusView] = useState('') // '' | 'menu' | 'snap' | 'preview' | 'album'
      const [snapDraft, setSnapDraft] = useState('')
      const [snapCaption, setSnapCaption] = useState('')
      const sending = useRef(false)

      useEffect(() => {
        setPlusView('')
        setSnapDraft('')
        setSnapCaption('')
      }, [gameId, turn, textVersion])

      const [selectedAlbumId, setSelectedAlbumId] = useState('')
      const [candidates, setCandidates] = useState(() => (initialCached ? initialCached.candidates : []))
      const [candOpen, setCandOpen] = useState(() => Boolean(initialCached?.open))
      const [candLoading, setCandLoading] = useState(false)
      const [candError, setCandError] = useState('')
      const [selectedCandIdx, setSelectedCandIdx] = useState(() => (initialCached ? initialCached.selectedIdx : -1))
      const listRef = useRef(null)
      const chatInputRef = useRef(null)
      const commentInputRef = useRef(null)
      const candCacheKeyRef = useRef(candCacheKey)

      const [posting, setPosting] = useState(false)
      const [postText, setPostText] = useState('')
      const [postPhoto, setPostPhoto] = useState('')
      const [postLoc, setPostLoc] = useState('')
      const [postSync, setPostSync] = useState(true)
      const [momentAlbumOpen, setMomentAlbumOpen] = useState(false)

      const [commentTarget, setCommentTarget] = useState('')
      const [commentText, setCommentText] = useState('')
      const [commentSync, setCommentSync] = useState(true)

      useEffect(() => {
        if (!isLatest || app !== 'wechat' || !gameId) return
        if ((phone?.unreadFromLinwei || 0) > 0) {
          call(ui, 'phone:wechat-read', { gameId })
            .then(res => { if (res?.phone) onUpdate(res.phone, res.context) })
            .catch(() => {})
        }
      }, [isLatest, app, gameId, phone?.unreadFromLinwei, ui])

      useEffect(() => {
        if (app === 'wechat' && listRef.current) {
          listRef.current.scrollTop = listRef.current.scrollHeight
        }
      }, [app, phone?.messages?.length])

      useEffect(() => {
        syncTextareaHeight(chatInputRef.current, CHAT_TEXTAREA_MAX_HEIGHT)
      }, [chatDraft, app, isLatest])

      useEffect(() => {
        syncTextareaHeight(commentInputRef.current, CMT_TEXTAREA_MAX_HEIGHT)
      }, [commentText, commentTarget, app])

      useEffect(() => {
        candCacheKeyRef.current = candCacheKey
        const cached = readWechatCandidateCache(candCacheKey)
        if (cached) {
          setCandidates(cached.candidates)
          setCandOpen(Boolean(cached.open))
          setSelectedCandIdx(cached.selectedIdx)
          setCandError('')
        } else {
          setCandidates([])
          setCandOpen(false)
          setSelectedCandIdx(-1)
          setCandError('')
        }
      }, [candCacheKey])

      const status = presenceMeta(context)
      const unread = phone?.unreadFromLinwei || 0
      const clockShort = String(context?.clock || '12:00').slice(0, 5)
      const moments = Array.isArray(phone?.moments) ? phone.moments : []
      const album = Array.isArray(phone?.album) ? phone.album : []
      const selectedAlbumItem = album.find(item => item.id === selectedAlbumId) || null
      const hasCandidates = candidates.length > 0

      const sendWechatPayload = async (textOverride, photoOverride) => {
        const text = String(textOverride ?? chatDraft).trim()
        const photo = String(photoOverride ?? chatPhoto).trim()
        if ((!text && !photo) || busy || sending.current || !isLatest) return
        sending.current = true
        setBusy(true)
        setNotice(null)
        try {
          const res = await call(ui, 'phone:wechat-send', { gameId, text, photo })
          setChatDraft('')
          setChatPhoto('')
          setSnapDraft('')
          setSnapCaption('')
          setSelectedAlbumId('')
          setPlusView('')
          clearWechatCandidateCache(candCacheKey)
          setCandidates([])
          setCandOpen(false)
          setCandError('')
          setSelectedCandIdx(-1)
          if (res?.phone) onUpdate(res.phone, res.context)
          if (res?.triggerMainChat && res?.mainChatText) {
            await sendToMainChat(ui, gameId, res.mainChatText)
          }
        } catch (err) {
          setNotice({ type: 'err', text: String(err?.message || err || '发送失败') })
        } finally {
          sending.current = false
          setBusy(false)
        }
      }

      const handleSendWechat = () => sendWechatPayload(chatDraft, chatPhoto)

      const setCandidateOpenState = nextOpen => {
        setCandOpen(nextOpen)
        if (candidates.length > 0) {
          writeWechatCandidateCache(candCacheKey, {
            candidates,
            open: nextOpen,
            selectedIdx: selectedCandIdx,
          })
        }
      }

      const handleGenerateCandidates = async () => {
        if (candLoading || busy || !isLatest || !gameId) return
        const requestKey = candCacheKey
        setCandOpen(true)
        setCandLoading(true)
        setCandError('')
        setSelectedCandIdx(-1)
        try {
          const res = await call(ui, 'phone:candidates', { gameId, count: 3 })
          if (res?.ok && Array.isArray(res.candidates) && res.candidates.length > 0) {
            writeWechatCandidateCache(requestKey, {
              candidates: res.candidates,
              open: true,
              selectedIdx: -1,
            })
            if (candCacheKeyRef.current === requestKey) {
              setCandidates(res.candidates)
              setCandOpen(true)
              setCandError('')
              setSelectedCandIdx(-1)
            }
          } else {
            if (candCacheKeyRef.current === requestKey) {
              setCandError(String(res?.error || '未能生成微信候选项，请重试'))
            }
          }
        } catch (err) {
          if (candCacheKeyRef.current === requestKey) {
            setCandError(String(err?.message || err || '生成微信候选项失败'))
          }
        } finally {
          setCandLoading(false)
        }
      }

      const handleToggleCandidates = () => {
        if (candLoading) return
        if (hasCandidates) {
          setCandidateOpenState(!candOpen)
          return
        }
        return handleGenerateCandidates()
      }

      const handlePickCandidate = (cand, idx) => {
        if (!cand?.text || busy) return
        setChatDraft(cand.text)
        setSelectedCandIdx(idx)
        setCandOpen(false)
        writeWechatCandidateCache(candCacheKey, {
          candidates,
          open: false,
          selectedIdx: idx,
        })
        if (chatInputRef.current && typeof chatInputRef.current.focus === 'function') {
          chatInputRef.current.focus()
        }
      }

      const handleAlbumSnapOnly = async () => {
        const caption = snapDraft.trim()
        if (!caption || busy || !isLatest) return
        setBusy(true)
        setNotice(null)
        try {
          const res = await call(ui, 'phone:album-snap', { gameId, caption })
          setSnapDraft('')
          setSnapCaption('')
          if (res?.phone) onUpdate(res.phone, res.context)
          if (res?.photo?.id) setSelectedAlbumId(res.photo.id)
          setPlusView('album')
          setNotice({ type: 'warn', text: res?.duplicated ? '相册里已有相同画面，已为你定位。' : '已存入手机相册（0 Token），可随时选发。' })
        } catch (err) {
          setNotice({ type: 'err', text: String(err?.message || err || '拍摄保存失败') })
        } finally {
          setBusy(false)
        }
      }

      const handleToggleLike = async momentId => {
        if (busy || !isLatest) return
        setBusy(true)
        try {
          const res = await call(ui, 'phone:moment-like', { gameId, momentId })
          if (res?.phone) onUpdate(res.phone, res.context)
        } catch (err) {
          setNotice({ type: 'err', text: String(err?.message || err || '点赞失败') })
        } finally {
          setBusy(false)
        }
      }

      const handlePostMoment = async () => {
        const text = postText.trim()
        const photo = postPhoto.trim()
        if ((!text && !photo) || busy || !isLatest) return
        setBusy(true)
        setNotice(null)
        try {
          const res = await call(ui, 'phone:moment-post', {
            gameId,
            text,
            photo,
            location: postLoc.trim(),
            syncToChat: postSync,
          })
          setPostText('')
          setPostPhoto('')
          setPostLoc('')
          setMomentAlbumOpen(false)
          setPosting(false)
          if (res?.phone) onUpdate(res.phone, res.context)
          if (res?.triggerMainChat && res?.mainChatText) {
            await sendToMainChat(ui, gameId, res.mainChatText)
          }
        } catch (err) {
          setNotice({ type: 'err', text: String(err?.message || err || '发布失败') })
        } finally {
          setBusy(false)
        }
      }

      const handleCommentMoment = async momentId => {
        const text = commentText.trim()
        if (!text || busy || !isLatest) return
        setBusy(true)
        setNotice(null)
        try {
          const res = await call(ui, 'phone:moment-comment', { gameId, momentId, text, syncToChat: commentSync })
          setCommentText('')
          setCommentTarget('')
          if (res?.phone) onUpdate(res.phone, res.context)
          if (res?.triggerMainChat && res?.mainChatText) {
            await sendToMainChat(ui, gameId, res.mainChatText)
          }
        } catch (err) {
          setNotice({ type: 'err', text: String(err?.message || err || '评论失败') })
        } finally {
          setBusy(false)
        }
      }

      return h('div', { className: 'lw-phone-stage' },
        h('div', { className: 'lw-iphone' },
          h('div', { className: 'lw-screen' },
            h('div', { className: 'lw-statusbar' },
              h('span', null, clockShort),
              h('div', { className: 'lw-island', 'aria-hidden': true }),
              h('span', { className: 'lw-sys-icons' }, h(SignalIcon), h('span', null, '5G'), h(BatteryIcon))),

            app === 'home'
              ? h('div', { className: 'lw-homescreen' },
                  h('div', { className: 'lw-lock-clock' },
                    h('div', { className: 'lw-lock-time' }, clockShort),
                    h('div', { className: 'lw-lock-date' }, `第${context.day || 1}天 · ${context.weekday || '周一'} · 林微${status.label}`)),
                  h('div', { className: 'lw-app-grid' },
                    h('button', { type: 'button', className: 'lw-app-icon-btn', onClick: () => setApp('wechat') },
                      h('span', { className: 'lw-app-tile is-wx' }, '💬'),
                      unread > 0 ? h('span', { className: 'lw-red-dot' }, String(unread)) : null,
                      h('span', null, '微信')),
                    h('button', { type: 'button', className: 'lw-app-icon-btn', onClick: () => setApp('moments') },
                      h('span', { className: 'lw-app-tile is-pyq' }, '✨'),
                      h('span', null, '朋友圈'))),
                  h('div', { style: { fontSize: 10.5, opacity: 0.6 } }, '点击图标进入 · 点击底部横条切换'))
              : app === 'wechat'
                ? renderPhoneWechatView({
                    status,
                    context,
                    notice,
                    setNotice,
                    listRef,
                    messages,
                    isLatest,
                    candOpen,
                    candLoading,
                    candError,
                    candidates,
                    selectedCandIdx,
                    hasCandidates,
                    busy,
                    chatDraft,
                    setChatDraft,
                    chatPhoto,
                    setChatPhoto,
                    chatInputRef,
                    plusView,
                    setPlusView,
                    snapDraft,
                    setSnapDraft,
                    snapCaption,
                    setSnapCaption,
                    album,
                    selectedAlbumId,
                    setSelectedAlbumId,
                    selectedAlbumItem,
                    handleGenerateCandidates,
                    setCandidateOpenState,
                    handleToggleCandidates,
                    handlePickCandidate,
                    sendWechatPayload,
                    handleSendWechat,
                    handleAlbumSnapOnly,
                  })
                : renderPhoneMomentsView({
                    isLatest,
                    posting,
                    setPosting,
                    notice,
                    setNotice,
                    busy,
                    postText,
                    setPostText,
                    postPhoto,
                    setPostPhoto,
                    postLoc,
                    setPostLoc,
                    postSync,
                    setPostSync,
                    momentAlbumOpen,
                    setMomentAlbumOpen,
                    album,
                    moments,
                    commentTarget,
                    setCommentTarget,
                    commentText,
                    setCommentText,
                    commentSync,
                    setCommentSync,
                    commentInputRef,
                    handlePostMoment,
                    handleToggleLike,
                    handleCommentMoment,
                  }),

            h('div', { className: 'lw-tabbar', role: 'tablist' },
              h('button', {
                type: 'button', role: 'tab', 'aria-selected': app === 'wechat',
                className: 'lw-tabbar-btn' + (app === 'wechat' ? ' is-active' : ''),
                onClick: () => setApp('wechat'),
              }, '💬 微信', unread > 0 ? h('span', { className: 'lw-tabbar-badge' }, String(unread)) : null),
              h('button', {
                type: 'button', role: 'tab', 'aria-selected': app === 'moments',
                className: 'lw-tabbar-btn' + (app === 'moments' ? ' is-active' : ''),
                onClick: () => setApp('moments'),
              }, `✨ 朋友圈 (${moments.length})`)),

            h('button', {
              type: 'button', className: 'lw-home-bar',
              title: app === 'home' ? '回到微信' : '返回手机主屏',
              onClick: () => setApp(prev => (prev === 'home' ? 'wechat' : 'home')),
            }, h('i')))))
    }

    const statusTabGroups = [
      { id: 'status', label: '状态', tabs: [['overview', '概览'], ['space', '时空作息'], ['relation', '关系周期']] },
      { id: 'daily', label: '日常', tabs: [['memory', '日程穿搭'], ['phone', '微信'], ['gift', '物品']] },
      { id: 'economy', label: '经济', tabs: [['work', '打工'], ['shop', '网购'], ['trade', '股市']] },
    ]

    function UnifiedStatusBar({ ui, gameId, turn, settled }) {
      const economyDrafts = useRef({})
      const [groupId, setGroupId] = useState('status')
      const [selectedTabs, setSelectedTabs] = useState({})
      const group = statusTabGroups.find(item => item.id === groupId)
      const tab = selectedTabs[groupId] || group.tabs[0][0]
      const [payload, setPayload] = useState(null)
      const [apptPayload, setApptPayload] = useState(null)
      const [turnBusy, setTurnBusy] = useState(false)
      const [histOpen, setHistOpen] = useState(false)

      useEffect(() => {
        if (!gameId) return
        let alive = true
        let phoneRead = 0, appointmentRead = 0
        const safeLoadPhone = () => {
          const request = ++phoneRead
          if (!gameId || !alive) return
          call(ui, 'phone:state', { gameId, ...(turn ? { turn } : {}) })
            .then(res => {
              if (!alive || request !== phoneRead || !res) return
              setPayload(res.openingPending ? { unavailable: true } : res)
            })
            .catch(() => {
              if (alive && request === phoneRead) setPayload(previous => previous || { unavailable: true })
            })
        }
        const safeLoadAppts = () => {
          const request = ++appointmentRead
          if (!gameId || !alive) return
          call(ui, 'appointments:state', { gameId, ...(turn ? { turn } : {}) })
            .then(res => { if (alive && request === appointmentRead && res) setApptPayload(res) })
            .catch(() => {})
        }
        safeLoadPhone()
        safeLoadAppts()
        let stopPhone = null
        let stopAppts = null
        // 切换开场白不会触发日程任务。结算后的底稿也无需等待模型。
        let stopStage = null
        let stopTurn = null
        try {
          stopTurn = ui.watchTurnState?.(gameId, state => {
            setTurnBusy(!!state.busy || state.settled === false)
            if (state.greeting && !stopStage) {
              stopStage = ui.watchStage?.(gameId, () => {
                safeLoadPhone()
                safeLoadAppts()
              })
            } else if (!state.greeting) {
              stopStage?.()
              stopStage = null
              if (state.settled) {
                safeLoadPhone()
                safeLoadAppts()
              }
            }
          })
        } catch {}
        try { stopPhone = ui.watchState?.(gameId, 'phone', safeLoadPhone) } catch {}
        try { stopAppts = ui.watchState?.(gameId, 'appointments', safeLoadAppts) } catch {}
        return () => {
          alive = false
          try { stopPhone?.() } catch {}
          try { stopStage?.() } catch {}
          try { stopTurn?.() } catch {}
          try { stopAppts?.() } catch {}
        }
      }, [ui, gameId, turn, settled])

      const draftKey = JSON.stringify([gameId, payload?.turn, payload?.textVersion])
      if (economyDrafts.current.key !== draftKey) {
        const market = economyDrafts.current.gameId === gameId ? economyDrafts.current.market : {}
        economyDrafts.current = { key: draftKey, gameId, market }
      }
      if (!gameId) return null

      if (!payload || payload.unavailable) {
        return h('div', { className: 'lw-panel-root', role: 'status' },
          payload ? '暂时无法读取林微状态' : '正在读取林微状态…')
      }
      const data = payload.statData || {}
      const ts = data.时空 || {}
      const sch = data.日程 || {}
      const cyc = data.生理周期 || {}
      const rel = data.关系 || {}
      const mem = data.记忆与扩展 || {}
      const ext = mem.预留扩展 || {}

      const day = str(ts.累计天数, '1')
      const weekday = str(ts.星期, '周一')
      const clock = str(ts.当前时间, '12:00')
      const slot = str(ts.时段, '午后')
      const heroLoc = str(ts.主角位置, '客厅画架')
      const linweiLoc = str(ts.林微位置, '客厅画架')
      const presence = str(ts.林微在场状态 || sch.林微在场状态, ts.是否同处一室 === false ? '各自独处' : '同处一室')
      const stageIdx = Number(rel.阶段索引) || 1
      const stageName = str(rel.关系阶段, '陌生合租')
      const aff = Math.max(0, Math.min(100, Number(rel.好感度 ?? 15)))
      const cap = Math.max(1, Math.min(100, Number(rel.阶段好感上限 ?? 25)))
      const cyclePhase = str(cyc.周期阶段, '经前敏感')
      const cycleDay = Math.max(1, Math.min(28, Number(cyc.周期天数 ?? 27)))
      const sensation = getCycleSensationText(cyclePhase, cyc.体感状态)
      const scenes = [...(apptPayload?.recentScenes || []), ...(apptPayload?.scenes || [])]
      const pendingAppointments = Array.isArray(apptPayload?.appointments) ? apptPayload.appointments : []
      const completedAppointments = Array.isArray(apptPayload?.completedAppointments)
        ? apptPayload.completedAppointments
        : Array.isArray(apptPayload?.allAppointments)
          ? apptPayload.allAppointments.filter(item => item && item.status === 'completed')
          : []
      const tasks = getStageTasks(stageIdx, rel.当前阶段任务, day)
      const doneCount = tasks.filter(x => x.done).length

      const phone = payload?.phone || { messages: [], moments: [], unreadFromLinwei: 0 }
      const context = payload?.context || { day: Number(day) || 1, weekday, clock, gameTime: `第${day}天 ${clock}`, presence }
      const isLatest = payload ? payload.isLatest !== false : true
      const unread = phone.unreadFromLinwei || 0

      if (!isLatest && !histOpen) {
        return h('div', { className: 'lw-panel-root' },
          h('button', {
            type: 'button',
            className: 'lw-hist-bar',
            onClick: () => setHistOpen(true),
          },
            h('span', null, `第 ${day} 天 ${clock} · 阶段 ${stageIdx}/4 ${stageName} · ♥ ${aff}/${cap}`),
            h('span', null, '展开历史状态 ▾')))
      }

      const presCls = presence === '同处一室' ? 'lw-pill-emerald' : presence === '各自独处' ? 'lw-pill-amber' : 'lw-pill-violet'
      const cycCls = cyclePhase === '生理期' ? ' lw-pill-rose' : cyclePhase === '经前敏感' ? ' lw-pill-amber' : ''
      const quietSensation = !sensation || sensation === '平稳'
      const unreadBadge = unread > 0 ? h('span', { className: 'lw-tab-dot', 'aria-label': `${unread} 条未读微信` }, String(unread)) : null

      return h('div', { className: 'lw-panel-root' },
        h('div', { className: 'lw-panel', 'data-linwei-client': CLIENT_REVISION, role: 'region', 'aria-label': '林微状态与微信' },
          // Header
          h('div', { className: 'lw-hero' },
            h('div', { className: 'lw-clock-col' },
              h('div', { className: 'lw-clock-row' },
                h('span', { className: 'lw-clock' }, clock),
                h('span', { className: 'lw-date-meta' }, `第 ${day} 天 · ${weekday}`),
                h('span', { className: 'lw-pill lw-pill-violet' }, slot)),
              h('div', { className: 'lw-pill-row' },
                h('span', { className: `lw-pill ${presCls}` }, presence),
                h('span', { className: `lw-pill${cycCls}` }, `${cyclePhase} · 第 ${cycleDay}/28 天`))),
            h('div', { className: 'lw-rel-col' },
              h('div', { className: 'lw-rel-top' },
                h('span', { className: 'lw-pill lw-pill-rose' }, `阶段 ${stageIdx}/4 · ${stageName}`)),
              h('div', null,
                h('div', { className: 'lw-aff-meta' },
                  h('span', null, '♥ 好感度'),
                  h('span', { className: 'lw-aff-val' }, `${aff} / ${cap}${aff >= cap && cap < 100 ? '（已达上限）' : ''}`)),
                h('div', { className: 'lw-bar-track' },
                  h('div', { className: 'lw-bar-fill', style: { width: `${Math.min(100, aff)}%` } }),
                  cap < 100 ? h('div', { className: 'lw-bar-cap-mark', style: { left: `${cap}%` } }) : null)))),

          h('div', { className: 'lw-tabs' },
            h('div', { className: 'lw-tabs-primary', role: 'group', 'aria-label': '林微面板分类' },
              statusTabGroups.map(({ id, label }) => h('button', {
                key: id,
                type: 'button',
                'aria-pressed': groupId === id,
                className: 'lw-tab-btn' + (groupId === id ? ' active' : ''),
                onClick: () => setGroupId(id),
              }, label, id === 'daily' && groupId !== 'daily' ? unreadBadge : null))),
            h('div', { className: 'lw-tabs-secondary', role: 'tablist', 'aria-label': group.label },
              group.tabs.map(([id, label]) => h('button', {
                key: id,
                type: 'button',
                role: 'tab',
                'aria-selected': tab === id,
                className: 'lw-tab-btn' + (tab === id ? ' active' : ''),
                onClick: () => setSelectedTabs(previous => ({ ...previous, [groupId]: id })),
              }, label, id === 'phone' ? unreadBadge : null)))),

          // Tab Panes
          h('div', { className: 'lw-body' },
            tab === 'overview'
              ? renderOverviewTab({
                  ext,
                  day,
                  clock,
                  heroLoc,
                  linweiLoc,
                  presence,
                  tasks,
                  doneCount,
                  pendingAppointments, scenes,
                  completedAppointments,
                })
              : tab === 'space'
                ? renderSpaceTab({
                    day,
                    clock,
                    heroLoc,
                    linweiLoc,
                    presence,
                    pendingAppointments, scenes,
                    completedAppointments,
                  })
                : tab === 'relation'
                  ? renderRelationTab({ stageIdx, cap, tasks, cyclePhase, cycleDay, sensation, quietSensation })
                  : tab === 'memory'
                    ? renderMemoryTab({ day, clock, ext, pendingAppointments, scenes, completedAppointments })
                    : ['work', 'shop', 'trade', 'gift'].includes(tab)
                      ? data.时空?.当前时间
                        ? h(EconomyTab, {
                            key: [gameId, payload.turn, payload.textVersion, day, clock, tab].join('/'),
                            cache: economyDrafts.current, pendingAppointments,
                            ui, gameId, payload, kind: tab === 'work' ? 'delivery' : tab, isLatest, turnBusy,
                          })
                        : h('div', { role: 'status' }, '等待本局时空初始化…')
                      : h(SlenderPhone, {
                        ui,
                        gameId,
                        phone,
                        context,
                        isLatest,
                        turn: payload?.turn ?? turn ?? 0,
                        textVersion: payload?.textVersion || '',
                        onUpdate: (nextPhone, nextCtx) => setPayload(prev => ({
                          ...(prev || {}),
                          phone: nextPhone,
                          context: nextCtx || context,
                        })),
                      }))))
    }

    function createLinweiClientPlugin() {
      return {
        name: PLUGIN,
        inject: ['tavernUi'],
        apply(ctx) {
          const ui = ctx.tavernUi
          if (!ui) return
          ensureStyles()
          ui.registerVariableReceiptSummary?.(summarizeTradeReceipt)
          ui.registerVariableReceiptSummary?.(summarizeInventoryReceipt)
          if (typeof ui.registerStatusSection === 'function') {
            try {
              ui.registerStatusSection({
                id: VIEW_ID,
                title: '林微状态与微信',
                render({ gameId }) {
                  if (!gameId) return null
                  return h(UnifiedStatusBar, { key: gameId, ui, gameId })
                },
              })
            } catch {}
          }
          if (typeof ui.registerMediaRenderer === 'function') {
            try {
              ui.registerMediaRenderer(MEDIA_WECHAT_KIND, InlineWechatMediaCard)
            } catch {}
            try {
              ui.registerMediaRenderer(MEDIA_MOMENT_KIND, InlineMomentMediaCard)
            } catch {}
          }
        },
        __test: {
          PLUGIN,
          VIEW_ID,
          STYLE_ID,
          MEDIA_WECHAT_KIND,
          MEDIA_MOMENT_KIND,
          UNIFIED_CSS,
          HOME_ROOMS,
          OUT_ROOMS,
          RoomGrid,
          AppointmentList,
          scheduleDays,
          renderScheduleItemRow,
          renderSpaceTab,
          renderMemoryTab,
          UnifiedStatusBar,
          EconomyTab,
          SlenderPhone,
          PolaroidPhotoCard,
          InlineWechatMediaCard,
          InlineMomentMediaCard,
          wechatCandidateCache,
          buildWechatCandidateCacheKey,
          readWechatCandidateCache,
          writeWechatCandidateCache,
          clearWechatCandidateCache,
          syncTextareaHeight,
        },
      }
    }

    return createLinweiClientPlugin()
  },
})
