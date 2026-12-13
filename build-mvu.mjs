#!/usr/bin/env node
// 一键打包《同居女友（林微）· MVU》为带内嵌程序控制插件的标准 .dshcard 卡包：
//   node build-mvu.mjs [输出路径(.dshcard 或 .json)]
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildMvuCard, cardName } from './mvu/card-source.mjs'
import { writeZipEntries } from './mvu/zip-writer.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const target = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(here, '同居女友-林微-MVU.dshcard')

const pluginDir = path.join(here, 'mvu-plugin')
const iconPath = path.join(here, 'assets/icon/images/main.png')

async function collectDir(dir, prefix) {
  const out = []
  for (const name of (await readdir(dir)).sort()) {
    const full = path.join(dir, name)
    const info = await stat(full)
    if (info.isDirectory()) out.push(...(await collectDir(full, prefix + name + '/')))
    else out.push({ path: prefix + name, content: await readFile(full) })
  }
  return out
}

async function main() {
  if (target.toLowerCase().endsWith('.json')) {
    const card = buildMvuCard({ includeIconAsset: false })
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, JSON.stringify(card, null, 2) + '\n', 'utf8')
    console.log(`已生成标准 MVU JSON 人物卡：${target}`)
    return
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
          '纯文字 MVU 轻量程序控制与随身手机插件：时空跨日推进、生理周期与每日作息、好感动态封顶、四阶段晋升，以及随身手机微信与朋友圈互动',
      },
    ],
  }

  const entries = [
    { path: 'card.json', content: JSON.stringify(card, null, 2) + '\n' },
    { path: 'dsh.json', content: JSON.stringify(manifest, null, 2) + '\n' },
    { path: 'assets/icon/images/main.png', content: await readFile(iconPath) },
    ...(await collectDir(pluginDir, `plugins/${pluginPkg.name}/`)),
  ]

  await mkdir(path.dirname(target), { recursive: true })
  await writeFile(target, writeZipEntries(entries))
  console.log(`已生成带内嵌 MVU 控制插件的 .dshcard 卡包：${target}（${entries.length} 个文件）`)
}

await main()
