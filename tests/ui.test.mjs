import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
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
  assert.equal(panels.length, 0, '不应再注册外部独立随身手机面板 registerPanel')
  assert.equal(composerActions.length, 0, '不应再注册输入框旁多余按钮 registerComposerAction')
  assert.equal(turnViews.length, 0, '不应塞在正文气泡里 registerTurnView')

  assert.equal(statusSections.length, 1, '应仅通过 registerStatusSection 常驻右侧栏酒馆状态页')
  assert.equal(statusSections[0].id, 'linwei-status-bar')
  assert.equal(statusSections[0].title, '林微状态与手机')
  assert.equal(typeof statusSections[0].render, 'function')

  // 校验一体化 5 页签与细长竖屏拟真手机样式（width: min(320px, 100%), height: 576px）
  assert.ok(mod.__test.UNIFIED_CSS.includes('repeat(5, minmax(0, 1fr))'))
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

test('client.js 状态栏升级校验：统一展示「📅 日程与约定」清单、日常/约定轻徽标、五档状态与已完成折叠', () => {
  const clientSource = readFileSync(new URL('../mvu-plugin/client.js', import.meta.url), 'utf8')
  assert.doesNotThrow(() => new vm.Script(clientSource, { filename: 'mvu-plugin/client.js' }))
  assert.equal(clientSource.includes('mem.最近事件'), false, 'client.js 不应再读取 mem.最近事件')
  assert.equal(clientSource.includes("'最近事件'"), false, 'client.js 不应再渲染「最近事件」标题')
  assert.ok(clientSource.includes('📅 日程与约定'), 'client.js 应渲染「📅 日程与约定」清单')
  assert.ok(clientSource.includes("call(ui, 'appointments:state'"), 'client.js 应查询 appointments:state')
  assert.ok(clientSource.includes("watchState?.(gameId, 'appointments'"), 'client.js 应订阅 appointments 频道实时同步')
  assert.ok(clientSource.includes('lw-appt-done-details'), 'client.js 应支持折叠查看已完成项')
  for (const srcBadge of ['日常', '约定']) {
    assert.ok(clientSource.includes(`'${srcBadge}'`), `client.js 应区分来源轻徽标「${srcBadge}」`)
  }
  for (const badge of ['待办', '即将到点', '已到点', '已完成', '已超时']) {
    assert.ok(clientSource.includes(`'${badge}'`), `client.js 应支持动态状态徽标「${badge}」`)
  }
})
