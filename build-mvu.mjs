#!/usr/bin/env node
// 一键打包《同居女友（林微）· MVU原型》为标准 Chara Card V3 JSON：
//   node build-mvu.mjs [输出路径]
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildMvuCard } from './mvu/card-source.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const target = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(here, '同居女友-林微-MVU原型.json')

const card = buildMvuCard()
await mkdir(path.dirname(target), { recursive: true })
await writeFile(target, JSON.stringify(card, null, 2) + '\n', 'utf8')
console.log(`已生成标准 MVU 人物卡：${target}`)
