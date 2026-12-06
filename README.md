# 林微 · 一间屋子（DSH Tavern 角色卡）

版本：`v7.4.0`

`一间屋子 · 林微` —— 真实 28 天生理周期可视化系统 + 精细时间 + 两级地图 + 手机场景，基于标准 6 基础工具（`self` / `item` / `social` + `speak` / `feel` / `recall`）与程序子系统隔离底板构建的 DSH Tavern 角色卡项目。

## 目录结构

- `card.json`：角色卡定义（`chara_card_v3`）
- `dsh.json`：DSH Card 清单（`formatVersion: 1`，`tavernApi: 2`）
- `assets/icon/images/main.png`：角色卡封面图标
- `plugins/room-bridge/`：`room-bridge` 插件源码（`index.mjs`、`client.js`、`package.json` 及立绘资源）
- `一间屋子-林微.dshcard`：可直接导入 DSH Tavern 的 `.dshcard` 成品包

## 重新打包 `.dshcard`

修改源码后，可在仓库根目录重新打包：

```bash
rm -f 一间屋子-林微.dshcard
zip -r 一间屋子-林微.dshcard card.json dsh.json assets plugins -x "*.DS_Store"
```
