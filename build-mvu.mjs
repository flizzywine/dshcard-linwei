#!/usr/bin/env node
// 一键打包《同居女友（林微）· MVU》为带内嵌程序控制插件的标准 .dshcard 卡包：
//   node build-mvu.mjs [输出路径(.dshcard 或 .json)]
// 打包前会自动按顺序拼装 mvu-plugin/ui/*.js 生成运行时单文件 mvu-plugin/client.js（不将 ui/ 散文件打入 .dshcard）。
import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { buildMvuCard, cardName } from './mvu/card-source.mjs'
import { writeZipEntries } from './mvu/zip-writer.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const pluginDir = path.join(here, 'mvu-plugin')
const uiDir = path.join(pluginDir, 'ui')
const clientOutputPath = path.join(pluginDir, 'client.js')
const iconPath = path.join(here, 'assets/icon/images/main.png')

export const CLIENT_UI_MODULES = [
  'styles.js',
  'helpers.js',
  'status-tabs.js',
  'phone-wechat.js',
  'phone-moments.js',
  'inline-cards.js',
  'economy.js',
  'entry.js',
]

function indentBlock(source, spaces = 4) {
  const pad = ' '.repeat(spaces)
  return source
    .replace(/\r\n/g, '\n')
    .trimEnd()
    .split('\n')
    .map(line => (line.length > 0 ? pad + line : ''))
    .join('\n')
}

export async function assembleClientBundle() {
  const shared = await readFile(path.join(pluginDir, 'economy.mjs'), 'utf8')
  const parts = [indentBlock(shared.replace(/^export /gm, ''))]
  for (const file of CLIENT_UI_MODULES) {
    const raw = await readFile(path.join(uiDir, file), 'utf8')
    parts.push(`    // --- module: ui/${file} ---\n${indentBlock(raw, 4)}`)
  }

  const revision = createHash('sha256').update(parts.join('\n\n')).digest('hex').slice(0, 12)
  const assembled = [
    '// AUTO-GENERATED FILE — DO NOT EDIT DIRECTLY.',
    `// 由 build-mvu.mjs 按顺序拼装自 mvu-plugin/ui/（${CLIENT_UI_MODULES.join(', ')}）。`,
    '// 《同居女友（林微）· MVU》右侧栏「酒馆状态」一体化 9 页签状态栏（概览 / 时空作息 / 关系周期 / 日程穿搭 / 随身手机 / 打工 / 网购 / 股市 / 物品）',
    'window.__ModuleLoader__.load({',
    "  id: 'linwei-mvu-controller',",
    '  factory: require => {',
    "    const React = require('react')",
    '    const { useState, useEffect, useRef } = React',
    '    const h = React.createElement',
    `    const CLIENT_REVISION = '${revision}'`,
    '',
    parts.join('\n\n'),
    '',
    '    return createLinweiClientPlugin()',
    '  },',
    '})',
    '',
  ].join('\n')

  await writeFile(clientOutputPath, assembled, 'utf8')
  return { outputPath: clientOutputPath, modules: CLIENT_UI_MODULES.slice(), bytes: Buffer.byteLength(assembled, 'utf8') }
}

async function collectDir(dir, prefix, { excludeDirs = new Set() } = {}) {
  const out = []
  for (const name of (await readdir(dir)).sort()) {
    const full = path.join(dir, name)
    const info = await stat(full)
    if (info.isDirectory()) {
      if (excludeDirs.has(name)) continue
      out.push(...(await collectDir(full, prefix + name + '/', { excludeDirs })))
    } else {
      out.push({ path: prefix + name, content: await readFile(full) })
    }
  }
  return out
}

export async function buildMvuPackage(outputArg) {
  const target = outputArg
    ? path.resolve(outputArg)
    : path.join(here, '同居女友-林微-MVU.dshcard')

  const assembled = await assembleClientBundle()

  if (target.toLowerCase().endsWith('.json')) {
    const card = buildMvuCard({ includeIconAsset: false })
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, JSON.stringify(card, null, 2) + '\n', 'utf8')
    console.log(`已生成标准 MVU JSON 人物卡：${target}`)
    return { target, entryCount: 1, assembled }
  }

  const pluginPkg = JSON.parse(await readFile(path.join(pluginDir, 'package.json'), 'utf8'))
  if (!pluginPkg?.name || !pluginPkg?.version) {
    throw new Error('mvu-plugin/package.json 缺少 name 或 version')
  }

  const card = buildMvuCard({ includeIconAsset: true })
  const manifest = {
    format: 'dshcard',
    formatVersion: 1,
    card: {
      version: card.data.character_version,
      title: cardName,
      author: card.data.creator,
    },
    requires: { tavernApi: 8 },
    plugins: [
      {
        name: pluginPkg.name,
        path: `plugins/${pluginPkg.name}/`,
        purpose:
          '纯文字 MVU 轻量程序控制与随身手机插件：时空跨日推进、生理周期、阶段场景与独立日程安排、好感动态封顶、四阶段晋升，以及随身手机微信与朋友圈互动',
      },
    ],
  }

  const entries = [
    { path: 'card.json', content: JSON.stringify(card, null, 2) + '\n' },
    { path: 'dsh.json', content: JSON.stringify(manifest, null, 2) + '\n' },
    { path: 'assets/icon/images/main.png', content: await readFile(iconPath) },
    ...(await collectDir(pluginDir, `plugins/${pluginPkg.name}/`, { excludeDirs: new Set(['ui']) })),
  ]

  await mkdir(path.dirname(target), { recursive: true })
  await writeFile(target, writeZipEntries(entries))
  console.log(
    `已拼装 mvu-plugin/client.js（${assembled.modules.length} 个子模块）并生成 .dshcard 卡包：${target}（${entries.length} 个文件）`,
  )
  return { target, entryCount: entries.length, entries: entries.map(e => e.path), assembled }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await buildMvuPackage(process.argv[2])
}
