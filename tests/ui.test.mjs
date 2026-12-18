import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { market } from '../mvu-plugin/market.mjs'
import { buildMvuCard } from '../mvu/card-source.mjs'

test('mvu-plugin/client.js 语法校验、ModuleLoader 面板注册与 package.json exports 配置', () => {
  const pkg = JSON.parse(readFileSync(new URL('../mvu-plugin/package.json', import.meta.url), 'utf8'))
  assert.equal(pkg.exports['./client'], './client.js')
  assert.equal(pkg.dsh?.client?.platform, 'web')
  assert.ok(Array.isArray(pkg.dsh?.client?.inject) && pkg.dsh.client.inject.includes('dsh-tavern-plugin'))

  const clientSource = readFileSync(new URL('../mvu-plugin/client.js', import.meta.url), 'utf8')
  // 编译语法检查
  const script = new vm.Script(clientSource, { filename: 'mvu-plugin/client.js' })

  let loadedModule = null
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(def) {
          loadedModule = def
        },
      },
    },
    document: undefined,
  }
  script.runInNewContext(sandbox)

  assert.ok(loadedModule, 'client.js 应调用 window.__ModuleLoader__.load')
  assert.equal(loadedModule.id, 'linwei-mvu-controller')

  const fakeReact = {
    createElement: () => null,
    useState: init => [init, () => {}],
    useEffect: () => {},
    useCallback: fn => fn,
    useRef: init => ({ current: init }),
  }
  const mod = loadedModule.factory(id => (id === 'react' ? fakeReact : null))
  assert.equal(mod.name, 'linwei-mvu-controller')
  assert.deepEqual([...mod.inject], ['tavernUi'])

  const priorStyle = { textContent: 'old styles' }
  sandbox.document = { getElementById: () => priorStyle }
  const panels = []
  const statusSections = []
  const composerActions = []
  const turnViews = []
  mod.apply({
    tavernUi: {
      registerPanel(spec) {
        panels.push(spec)
      },
      registerStatusSection(spec) {
        statusSections.push(spec)
      },
      registerComposerAction(spec) {
        composerActions.push(spec)
      },
      registerTurnView(spec) {
        turnViews.push(spec)
      },
      watchState() {
        return () => {}
      },
    },
  })
  assert.equal(priorStyle.textContent, mod.__test.UNIFIED_CSS)
  assert.match(priorStyle.textContent, /lw-appt-meta/)
  assert.equal(panels.length, 0, '不应再注册外部独立随身手机面板 registerPanel')
  assert.equal(composerActions.length, 0, '不应再注册输入框旁多余按钮 registerComposerAction')
  assert.equal(turnViews.length, 0, '不应塞在正文气泡里 registerTurnView')

  assert.equal(statusSections.length, 1, '应仅通过 registerStatusSection 常驻右侧栏酒馆状态页')
  assert.equal(statusSections[0].id, 'linwei-status-bar')
  assert.equal(statusSections[0].title, '林微状态与手机')
  assert.equal(typeof statusSections[0].render, 'function')

  // 校验一体化 8 页签与细长竖屏拟真手机样式（width: min(320px, 100%), height: 576px）
  assert.ok(mod.__test.UNIFIED_CSS.includes('repeat(12, minmax(0, 1fr))'))
  assert.ok(mod.__test.UNIFIED_CSS.includes('width: min(320px, 100%);'))
  assert.ok(mod.__test.UNIFIED_CSS.includes('height: 576px;'))
  assert.ok(mod.__test.UNIFIED_CSS.includes('.lw-iphone'))
  assert.ok(mod.__test.UNIFIED_CSS.includes('.lw-island'))
  assert.ok(mod.__test.UNIFIED_CSS.includes('.lw-tabbar'))
  assert.ok(mod.__test.UNIFIED_CSS.includes('.lw-home-bar'))
  assert.ok(mod.__test.UNIFIED_CSS.includes('.lw-cycle-legend'))

  // 校验 card-source 不再把 <mvu-status/> 替换成重复 iframe
  const builtCard = buildMvuCard()
  assert.equal(
    builtCard.data.extensions.regex_scripts.some(r => r.id === 'linwei-mvu-status-view'),
    false,
    '旧版 <mvu-status/> iframe 替换正则应已移除避免重复渲染',
  )
})

test('client.js 状态栏升级校验：统一展示「📅 日程与约定」清单、约定轻徽标、五档状态与已完成折叠', () => {
  const clientSource = readFileSync(new URL('../mvu-plugin/client.js', import.meta.url), 'utf8')
  assert.doesNotThrow(() => new vm.Script(clientSource, { filename: 'mvu-plugin/client.js' }))
  assert.equal(clientSource.includes('mem.最近事件'), false, 'client.js 不应再读取 mem.最近事件')
  assert.equal(clientSource.includes("'最近事件'"), false, 'client.js 不应再渲染「最近事件」标题')
  assert.ok(clientSource.includes('📅 日程与约定'), 'client.js 应渲染「📅 日程与约定」清单')
  assert.ok(clientSource.includes("call(ui, 'appointments:state'"), 'client.js 应查询 appointments:state')
  assert.ok(clientSource.includes("watchState?.(gameId, 'appointments'"), 'client.js 应订阅 appointments 频道实时同步')
  assert.ok(clientSource.includes('lw-appt-done-details'), 'client.js 应支持折叠查看已完成项')
  for (const badge of ['待办', '当前时段', '已到点', '已完成', '已超时']) {
    assert.ok(clientSource.includes(`'${badge}'`), `client.js 应支持动态状态徽标「${badge}」`)
  }
})

test('client.js 精简与自由真实地名回归：移除林微心境/关键记忆/固定外出格，并动态渲染列表外新地名卡片', () => {
  const clientSource = readFileSync(new URL('../mvu-plugin/client.js', import.meta.url), 'utf8')
  assert.equal(clientSource.includes('林微心境'), false, 'client.js 不应再读取或渲染林微心境')
  assert.equal(clientSource.includes('关键记忆'), false, 'client.js 不应再读取或渲染关键记忆')
  assert.equal(clientSource.includes('心境：'), false, 'client.js 顶部不应再渲染心境胶囊')
  assert.equal(clientSource.includes("'外出'"), false, 'client.js 城市室外不应包含固定「外出」格子')

  const script = new vm.Script(clientSource, { filename: 'mvu-plugin/client.js' })
  let loadedModule = null
  script.runInNewContext({
    window: { __ModuleLoader__: { load(def) { loadedModule = def } } },
    document: undefined,
  })
  const h = (type, props, ...children) => ({
    type,
    props: props || {},
    children: children.flat(Infinity).filter(c => c !== null && c !== undefined && c !== false),
  })
  const fakeReact = {
    Fragment: 'Fragment',
    createElement: h,
    useState: init => [init, () => {}],
    useEffect: () => {},
    useCallback: fn => fn,
    useRef: init => ({ current: init }),
  }
  const mod = loadedModule.factory(id => (id === 'react' ? fakeReact : null))
  const { HOME_ROOMS, OUT_ROOMS, RoomGrid, renderMemoryTab } = mod.__test

  assert.equal(HOME_ROOMS.includes('外出'), false)
  assert.equal(OUT_ROOMS.includes('外出'), false)

  const flattenText = node => {
    if (node === null || node === undefined) return ''
    if (typeof node === 'string' || typeof node === 'number') return String(node)
    if (Array.isArray(node)) return node.map(flattenText).join(' ')
    return (node.children || []).map(flattenText).join(' ')
  }

  // 1) 两人都在常用地标内：城市室外仅渲染 4 张常用地标卡，无「外出」
  const gridDefault = RoomGrid({ rooms: OUT_ROOMS, heroLoc: '客厅画架', linweiLoc: '街角咖啡馆' })
  assert.equal(gridDefault.children.length, 4)
  assert.equal(flattenText(gridDefault).includes('外出'), false)

  // 2) 陈言与林微同在列表外新地名「市立美术馆」：动态多渲染 1 张卡片并同时标出陈言与林微
  const gridSameCustom = RoomGrid({ rooms: OUT_ROOMS, heroLoc: '市立美术馆', linweiLoc: '市立美术馆' })
  assert.equal(gridSameCustom.children.length, 5)
  const museumCell = gridSameCustom.children[4]
  assert.equal(museumCell.props.className, 'lw-room-cell has-both')
  assert.ok(flattenText(museumCell).includes('市立美术馆'))
  assert.ok(flattenText(museumCell).includes('陈言'))
  assert.ok(flattenText(museumCell).includes('林微'))

  // 3) 两人分别在不同新地名（江边 vs 火锅店）：动态多渲染 2 张卡片分别标注
  const gridSplitCustom = RoomGrid({ rooms: OUT_ROOMS, heroLoc: '江边', linweiLoc: '火锅店' })
  assert.equal(gridSplitCustom.children.length, 6)
  assert.equal(gridSplitCustom.children[4].props.className, 'lw-room-cell has-hero')
  assert.ok(flattenText(gridSplitCustom.children[4]).includes('江边'))
  assert.equal(gridSplitCustom.children[5].props.className, 'lw-room-cell has-linwei')
  assert.ok(flattenText(gridSplitCustom.children[5]).includes('火锅店'))

  // 4) 日程穿搭页签仅保留日程与当前衣着，不再渲染关键记忆区块
  const memTabTree = renderMemoryTab({
    day: '1',
    clock: '12:00',
    ext: { 当前衣着简述: '奶白针织开衫' },
    pendingAppointments: [],
    completedAppointments: [],
    apptText: '',
  })
  const memTabText = flattenText(memTabTree)
  assert.ok(memTabText.includes('当前衣着'))
  assert.equal(memTabText.includes('关键记忆'), false)

  // 5) 纯文字照片框精简回归：仅保留简洁边框+「照片」淡色顶栏与正文描述，去掉 35mm / INSTANT · FILM / 实拍 / 取景框折线
  const { PolaroidPhotoCard, UNIFIED_CSS } = mod.__test
  const photoTree = PolaroidPhotoCard({
    photo: '临窗木桌上摊着速写本与一杯冰美式',
    gameTime: '第5天 11:50',
    location: '街角咖啡馆',
    variant: 'wechat',
  })
  const photoText = flattenText(photoTree)
  assert.equal(photoTree.props.className, 'lw-polaroid')
  assert.ok(photoText.includes('照片'))
  assert.ok(photoText.includes('临窗木桌上摊着速写本与一杯冰美式'))
  assert.ok(photoText.includes('街角咖啡馆 · 第5天 11:50'))
  assert.equal(photoText.includes('35mm'), false)
  assert.equal(photoText.includes('INSTANT'), false)
  assert.equal(photoText.includes('实拍'), false)
  assert.equal(photoText.includes('随手拍'), false)
  assert.equal(UNIFIED_CSS.includes('.lw-vf-c'), false)
  assert.equal(UNIFIED_CSS.includes('.lw-polaroid-film'), false)

  // 6) 底部说明页脚已彻底移除
  assert.equal(clientSource.includes('一体化 MVU 状态面板'), false)
  assert.equal(clientSource.includes('程序自动同步时空'), false)
  assert.equal(clientSource.includes('lw-foot'), false)
  assert.equal(UNIFIED_CSS.includes('.lw-foot'), false)

  // 7) 已移除离线滞留文案与冗余 CSS 类
  assert.equal(clientSource.includes('留作未读'), false, 'client.js 不应再包含离线滞留提示文案')
  assert.equal(UNIFIED_CSS.includes('.lw-delay-banner'), false)
  assert.equal(UNIFIED_CSS.includes('.lw-loc-act'), false)
  assert.equal(UNIFIED_CSS.includes('.lw-sched-list'), false)

  const preview = flattenText(mod.__test.AppointmentList({
    list: [], scenes: [{ id: 'd1', day: 6, time: '11:00', title: '窗台上迷路的猫' }],
  }))
  assert.match(preview, /第6天.*11:00.*窗台上迷路的猫/s)
  assert.doesNotMatch(preview, /待办|超时|暂无日程与约定/)
  assert.match(preview, /参与者未记录.*地点未定/s)
  const rich = flattenText(mod.__test.AppointmentList({
    list: [], scenes: [{ id: 'd2', day: 6, weekday: '周六', time: '09:45', location: '小区超市', participants: ['林微'], title: '采购日用品' }],
  }))
  assert.match(rich, /周六.*09:45.*采购日用品.*林微.*小区超市/s)
  assert.doesNotMatch(rich, /陈言/)
  const { scheduleDays, renderScheduleItemRow } = mod.__test
  const friday = { id: 'a', title: '散步', day: 5, period: '晚上', time: '19:00', weekday: '周五' }
  const scenes = [
    { day: 7, period: '上午', title: '读书' },
    { day: 6, period: '清晨', title: '晨跑' },
    { day: 5, period: '深夜', title: '看星星' },
    { day: 5, period: '下午', title: '画画' },
    { ...friday, id: 'copy' },
  ]
  const list = [friday, { day: 6, period: '深夜', time: '00:15', title: '看月亮' },
    { day: 5, period: '晚上', time: '18:10', title: '吃饭' }, friday]
  const days = scheduleDays(scenes, list)
  assert.deepEqual(Array.from(days, group => Array.from(group.rows, row => row.title)),
    [['画画', '吃饭', '散步', '看星星'], ['看月亮', '晨跑'], ['读书']])
  assert.equal(days[0].rows[2].kind, 'appointment')
  const flow = flattenText(mod.__test.AppointmentList({ list, scenes }))
  assert.equal(flow.match(/第5天/g).length, 1)
  assert.match(flow, /散步.*约定.*看星星.*第6天.*凌晨.*00:15.*晨跑.*第7天/s)
  const aptRow = renderScheduleItemRow(
    { id: 'apt_1', timing: 'overdue', kind: 'appointment', source: 'appointment', day: 5, time: '14:00', title: '江边喝咖啡', location: '江边咖啡馆', participants: ['林微', '陈言'], status: 'pending' },
    1,
    5,
    '15:15',
  )
  assert.equal(aptRow.props.className, 'lw-appt-item is-overdue', 'appointment 超时 75m 仍保持 is-overdue 标红')
  assert.match(flattenText(aptRow), /14:00.*江边喝咖啡.*约定.*林微、陈言.*江边咖啡馆/s)
})

test('随手拍回车只预览，重拍保留配文，取消不发送，确认传入独立图文', () => {
  const source = readFileSync(new URL('../mvu-plugin/ui/phone-wechat.js', import.meta.url), 'utf8')
  const nodes = [], sent = []
  const render = vm.runInNewContext(source + '\nrenderPhoneWechatView', {
    React: { Fragment: 'fragment' }, PolaroidPhotoCard: 'photo',
    h(type, props, ...children) { nodes.push({ type, props, children }) },
  })
  const state = {
    status: {}, messages: [], isLatest: true, candidates: [], chatDraft: '', chatPhoto: '',
    plusView: 'snap', snapDraft: '窗外的云', snapCaption: '',
    setPlusView(value) { state.plusView = value },
    setSnapDraft(value) { state.snapDraft = value },
    setSnapCaption(value) { state.snapCaption = value },
    sendWechatPayload(...args) { sent.push(args) },
  }
  function control(name) {
    nodes.length = 0
    render(state)
    return nodes.find(n => n.props?.['aria-label'] === name || n.children.includes(name)).props
  }
  control('照片画面').onKeyDown({ key: 'Enter', preventDefault() {} })
  control('照片配文').onChange({ target: { value: '像鲸鱼吗？' } })
  control('重拍').onClick()
  control('照片画面').onChange({ target: { value: '一朵白云' } })
  control('拍照预览').onClick()
  assert.equal(control('照片配文').value, '像鲸鱼吗？')
  assert.deepEqual(sent, [])
  control('发送给林微').onClick()
  assert.deepEqual(sent, [['像鲸鱼吗？', '一朵白云']])
  control('取消').onClick()
  assert.deepEqual([state.plusView, state.snapDraft, state.snapCaption, sent.length], ['', '', '', 1])
})

test('网购与股票加入输入框，骑手接单仍直接提交且失败重试复用请求号', async () => {
  let mod, cursor = 0
  const hooks = [], buttons = [], fields = [], calls = [], staged = []
  const react = {
    createElement(type, props, ...children) {
      if (type === 'button') buttons.push({ ...props, text: children[0] })
      if (type === 'input') fields.push(props)
    },
    useState(value) {
      const index = cursor++
      if (!(index in hooks)) hooks[index] = value
      return [hooks[index], next => { hooks[index] = next }]
    },
    useRef(value) {
      const index = cursor++
      return hooks[index] ||= { current: value }
    },
  }
  vm.runInNewContext(readFileSync(new URL('../mvu-plugin/client.js', import.meta.url), 'utf8'), {
    window: { __ModuleLoader__: { load(def) { mod = def.factory(() => react) } } },
    crypto: globalThis.crypto,
  })
  const props = {
    gameId: 'one', kind: 'shop', isLatest: true, cache: {},
    payload: { turn: 1, textVersion: 'abc', statData: { 时空: { 当前时间: '12:00', 累计天数: 1 } } },
    ui: {
      async submitAction(input) {
        calls.push(input)
        if (calls.length === 1) throw Error('网络中断')
        return { ok: true }
      },
      stageAction(input) {
        staged.push(input)
        return true
      },
    },
  }
  const render = () => {
    cursor = buttons.length = fields.length = 0
    mod.__test.EconomyTab(props)
  }
  const button = name => {
    render()
    return buttons.find(b => b.text === name || b['aria-label'] === name)
  }
  const field = name => {
    render()
    return fields.find(f => f['aria-label'] === name)
  }
  const fill = (name, value) => field(name).onChange({ target: { value } })
  const stage = props.ui.stageAction
  const shopConfirm = '将购物单加入输入框'
  button('增加连衣裙').onClick()
  assert.ok(button(shopConfirm).disabled)
  button('清空').onClick()
  button('增加专业画笔套装').onClick()
  button('增加奶茶').onClick()
  button('增加奶茶').onClick()
  delete props.ui.stageAction
  assert.ok(button(shopConfirm).disabled)
  props.ui.stageAction = stage
  assert.equal(staged.length, 0)
  await button(shopConfirm).onClick()
  hooks.length = 0
  await button(shopConfirm).onClick()
  assert.equal(calls.length, 0)
  assert.equal(staged[0].requestId, staged[1].requestId)
  assert.equal(staged[0].payload.quantities[0], 2)
  assert.equal(staged[0].payload.quantities[4], 1)
  assert.equal(staged[0].label, '网购 · 奶茶×2、专业画笔套装×1 · 实付 ¥294')
  assert.match(staged[0].details, /奶茶 ¥18 × 2 = ¥36/)
  staged.length = 0
  hooks.length = 0
  props.kind = 'delivery'
  assert.ok(button('确认接单').disabled)
  button('1 小时').onClick()
  buttons.find(b => b.className === 'lw-route').onClick()
  assert.equal(button('1 小时')['aria-pressed'], false)
  button('4 小时').onClick()
  const submit = button('确认接单').onClick
  await Promise.all([submit(), submit()])
  assert.equal(calls.length, 1)
  await button('确认接单').onClick()
  assert.equal(calls[0].requestId, calls[1].requestId)
  assert.equal(calls[1].payload.kind, 'delivery')
  assert.equal(calls[1].payload.hours, 4)
  assert.equal(calls[1].payload.quantities, undefined)
  assert.equal(calls[1].payload.ids.length, 0)
  assert.ok(button('已提交，等待结算').disabled)
  hooks.length = 0
  props.kind = 'trade'
  props.payload.quotes = [{ name:'安泰银行', price:12000, open:11900, series:[[11900,12000],[11800,12000],[11700,12000]] }]
  const openStock = index => {
    render()
    buttons.find(b => b.className === 'lw-quote-row' && b.key === index)
      .onClick({ currentTarget: { closest: () => null } })
  }
  openStock(0)
  button('30日').onClick()
  button('卖出').onClick()
  button('全卖').onClick()
  assert.ok(button('将卖出单加入输入框').disabled)
  button('买入').onClick()
  fill('买入预算', '100')
  assert.equal(field('交易股数').value, '0.83')
  props.payload.quotes[0].price = 12100
  assert.equal(field('买入预算').value, '')
  assert.ok(button('将买入单加入输入框').disabled)
  props.payload.quotes[0].price = 12000
  fill('买入预算', '500.01')
  assert.ok(button('将买入单加入输入框').disabled)
  fill('交易股数', '0.01')
  assert.equal(field('买入预算').value, '1.20')
  fill('买入预算', '.01')
  assert.ok(button('将买入单加入输入框').disabled)
  button('全部').onClick()
  assert.equal(field('买入预算').value, '499.20')
  assert.equal(button('全部')['aria-pressed'], true)
  hooks.length = 0 // 切页后同一版本保留股数与金额
  assert.equal(field('交易股数').value, '4.16')
  assert.equal(calls.length, 2)
  assert.equal(staged.length, 0)
  delete props.ui.stageAction
  assert.equal(button('将买入单加入输入框').disabled, true)
  props.ui.stageAction = stage
  await button('将买入单加入输入框').onClick()
  await button('将买入单加入输入框').onClick()
  assert.equal(calls.length, 2) // 股票从输入框发送，持仓面板不调用 submitAction
  assert.equal(staged[0].requestId, staged[1].requestId)
  assert.equal(staged[0].payload.lots, 41600)
  assert.equal(staged[0].payload.price, 12000)
  assert.match(staged[0].label, /安泰银行 · 4\.16 股 × ¥120 · 实付 ¥499\.20/)

  // 旧记录只有名称，打开面板应定位到原来的编号，保留万分位。
  hooks.length = 0
  props.cache = {}
  props.payload.quotes = market(props.payload.statData, 42, true)
  const book = { records: [{ name:'跳糖', side:'buy', lots:367085, price:289, delta:-10609 }],
    positions: { 4:{ lots:367085, cost:10609 } } }
  props.payload.statData.经济 = { 余额分:33220, 交易:book }
  openStock(4)
  button('卖出').onClick()
  fill('目标到账', '1')
  assert.equal(Number(field('交易股数').value) > 0, true)
  assert.equal(button('将卖出单加入输入框').disabled, false)
  fill('交易股数', '36.7086')
  assert.ok(button('将卖出单加入输入框').disabled)
  button('全卖').onClick()
  assert.equal(field('交易股数').value, '36.7085')
  await button('将卖出单加入输入框').onClick()
  assert.equal(calls.length, 2)
  assert.equal(staged[2].payload.coin, 4)
  assert.equal(staged[2].payload.lots, 367085)
  assert.equal(book.records[0].name, '跳糖')
})
