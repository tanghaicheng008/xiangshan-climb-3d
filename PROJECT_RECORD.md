# 中国名山登顶记 3D（原名：北京名山登顶记 3D）· 项目记录

> 记录日期：2026-12-22
> 项目性质：参考《鳌太线模拟器》（https://www.bilibili.com/toy/aotai）玩法与页面组织方式制作的北京登山 3D 网页游戏
> 仓库：https://github.com/tanghaicheng008/xiangshan-climb-3d （Private，main 分支，首个提交 `38eecdb`）

---

## 一、本地位置与运行

| 用途 | 路径 |
|---|---|
| 主项目（与 GitHub 同步） | `C:\Users\THC\WorkBuddy\2026-12-22-19-28-25\xiangshan-climb-3d\` |
| 离线直接玩 | 双击上述目录中的 `index.html` |
| 12 人联机 | 在该目录执行 `node server.js --port 8099`，访问 `http://127.0.0.1:8099/index.html` |
| 本机时间戳备份 | `C:\Users\THC\WorkBuddy\2026-12-22-19-28-25\backups\xiangshan-climb-3d-20261222-2304\` |
| GitHub 就绪压缩包 | `C:\Users\THC\WorkBuddy\2026-12-22-19-28-25\xiangshan-climb-3d-github-ready.zip` |
| 干净上传目录（无 `.git`） | `C:\Users\THC\WorkBuddy\2026-12-22-19-28-25\xiangshan-climb-3d-upload\` |
| 开发工作日志 | `C:\Users\THC\WorkBuddy\2026-12-22-19-28-25\.workbuddy\memory\2026-12-22.md` |

**后续更新并推送 GitHub**（Git 凭据已缓存，无需再次登录）：

```powershell
cd "C:\Users\THC\WorkBuddy\2026-12-22-19-28-25\xiangshan-climb-3d"
git add -A
git commit -m "更新说明"
git push
```

---

## 二、需求演进

1. **初版（2D）**：参考鳌太线页面与 GitHub 相似开源网页游戏，提炼核心机制，制作「爬北京香山」2D 网页游戏，含开始界面、路线推进、体力/进度、随机事件、结算与重开。项目目录 `xiangshan-climb-3d` 同级 `xiangshan-climb/` 保留 2D 基线。
2. **3D 化**：改用 Three.js 程序化地形、山道、林木、天空着色器、天气粒子与阴影，实现真正 3D 山脊攀登。
3. **卡通角色与联机**：Q 版十二生肖选择、雷电/暴风雪/地震/暴雨四类持续灾害、中途安全屋、最多 12 人在线房间制。
4. **扩展与沉浸**：由香山扩至北京 14 座名山与长城，标注 112 处著名景点、42 座补给站，强化 3D 渲染与观景/歇脚实景，形象更可爱。
5. **声音纠偏**：按用户要求取消自动配音介绍，改为 🔊 按钮手动点读；右上角面板可切「手动点读 / 自动旁白 / 关闭语音」；新增五声音阶自适应配乐与风、雨、溪流、鸟鸣、炉火环境音。
6. **登顶与难度**：登顶站上 3D 金银铜领奖台（第 4–12 名合影台）、按用时与总分排 1/2/3 名、记录用时/分数/最佳成绩/历史、提高难度并设严格正确操作判定（误用快步或灾害错误处置直接判负）。
7. **备份与上传**：一键本机备份脚本 + 压缩包；通过 PowerShell Git 推送到用户 GitHub 仓库。

---

## 三、已实现功能

- **14 座北京名山 / 长城**：香山、灵山、大海坨山、百花山、云蒙山、妙峰山、莲花山、莽山（蟒山）、西山、鹫峰、百望山、景山、八达岭长城、慕田峪长城。
- **112 处著名景点**：每山 8 处，含海拔、场景、详细介绍与手动点读语音；`M` 键打开景点手册，3D 场景中以可点击徽章标出。
- **42 座补给站**：每山 3 座，可补给、避险、歇脚；统一使用 `p` 进度字段并在 `SAFE_HOUSES` 中回退映射 `progress`。
- **十二生肖 Q 版角色**：大头大眼双高光、腮红微笑、绒球帽、围巾，各带天赋；眨眼、开心/惊慌表情、坐下休息姿势与登顶欢呼。
- **四类灾害与严格判定**：雷电、暴风雪、地震（山体震动）、暴雨；灾害持续、险陡坡或扭伤时严禁「加快脚步」；每类灾害设 1 个标 ⚠ 的致命错误选项，选错立即失败并给出安全指引；15:30 清场（谨慎玩法整体通关率约 35%）。
- **登顶领奖台与排名**：`js/rank.js` 实现 12 人竞速排名（登顶按用时升序、同时间按总分），`js/world.js` 渲染 3D 领奖台并即时切机位；`js/state.js` 按山保存最佳分数、最快用时与最近 12 条历史。
- **3D 场景**：按山主题重建地形与天空着色器、云层、谷雾、层叠远山、飞鸟、动态天光、2048 PCFSoft 阴影、长城城墙垛口、水波、炊烟；`G` 键进入观景/歇脚实景（坐姿、营火、热茶与蒸汽）。
- **声音**：默认手动点读（`speechSynthesis`，优先本地 `zh-CN`，`rate 0.83 / pitch 0.92`），不自动朗读；WebAudio 五声音阶自适应配乐（山野/攀登/休整/灾害/登顶）及环境音。
- **12 人联机**：零依赖 Node.js HTTP + SSE，房间键按 `ROOM:MOUNTAIN` 隔离，同步位置、体力、水分、用时、分数与灾害；离线自动补足 11 位生肖 AI 同伴。

---

## 四、项目结构（20 个文件）

```
index.html          页面骨架、HUD、弹窗、结算双栏与领奖台观礼窗
styles.css          山地主题视觉、响应式与紧凑排版
server.js           零依赖 Node.js HTTP + SSE 联机服务器
README.md           使用与部署说明
backup.js           一键时间戳本机备份
.gitignore
vendor/three.min.js 离线内置 Three.js r149（608 KB）
js/
  zodiac.js         十二生肖数据、天赋与 SVG 头像
  characters.js     Q 版 3D 生肖角色、动画、坐姿与表情
  mountains.js      14 座山 / 112 景点 / 42 补给站静态数据
  data.js           当前山峰动态容器、装备、天气、事件、灾害与分岔
  state.js          状态创建、按山存档、成绩历史
  rank.js           12 人登顶排名与离线对手成绩模型
  engine.js         推进、正确操作判定、灾害、补给与结算评分
  music.js          自适应配乐与环境音
  audio.js          手动点读 / 自动旁白语音与字幕
  world.js          Three.js 场景、天气、风景、休整与 3D 领奖台
  net.js            SSE 联机客户端与离线 AI 同伴
  render.js         HUD、选山、景点手册、榜单与结算渲染
  main.js           总控制器与输入绑定
```

---

## 五、验证结果

- 全部 `js/*.js`、`server.js`、`backup.js` 语法检查通过。
- 14 山 × 30 局模拟：谨慎玩法登顶率 60%–100%；莽撞快步 0%；四类灾害错误处置 20/20 必败；灾害/陡坡中误按快步 20/20 必败。
- DOM 冒烟测试：选山、手动点读（默认 `autoSpoken=0`）、声音三模式、配乐开关、观景/歇脚、112 景点、42 补给站、领奖台、名次与历史均通过。
- 12 人 SSE 联机：房间按山隔离、`minutes/score` 同步通过。
- Edge 真实浏览器截图：0 JS 错误，登顶领奖台全流程正常。
- GitHub 推送后逐目录核对：20 个文件与本地完全一致。

---

## 六、关键问题与修复备忘

| 问题 | 修复 |
|---|---|
| 2D 英文残留、数值失衡、DOM 测试桩 | 中文化、400 局模拟调参、修正测试桩 |
| 3D HUD 中间无法拖动、生肖尾部重复 | 调整 `pointer-events`、统一先建 `tailPivot` |
| 联机旧进程心跳异常、灾害重复掷出 | 重启服务、修 `prune`/`syncDisasterExpiry`、灾害由服务端统一广播 |
| 非香山补给站失效 | `stations` 用 `p`，`SAFE_HOUSES` 补 `progress = p` 回退 |
| 高海拔过难、14 山缺分岔 | 调整相对爬升体力系数与高难山补给恢复、补通用岔路 |
| 首页标题裁切、顶部 `undefined`、景点标签重叠 | 安全居中、修图标字段、改可点击徽章 |
| 3D 标牌 `undefined m` | `ROUTE` 补 `alt` 字段 |
| 自动配音与用户意图冲突 | 取消自动朗读，默认手动点读 + 声音面板 |
| 领奖台被地形遮挡、镜头未到位、名次牌挡角色、用时小数 | 垫高石台、即时切机位、调整牌子与镜头、`Math.round`、结算清灾害状态 |
| 模拟发现 `GRADE_TEXT` 引用错误、离线生肖字段不匹配 | 修引用与 `rank.js` 名单读取 |
| GitHub MCP 连接器只读（创建仓库/写文件均 403） | 用户网页建空仓库，本机 PowerShell + Git Credential Manager 浏览器授权 `git push` 成功 |

---

## 七、提示与后续

- 灵山（东灵山）、百花山等路线存在季节性封山或闭园管理，游戏内已标注安全提示；现实登山请遵守景区规定。
- 若需免费 GitHub Pages 在线试玩：把仓库可见性改为 Public，再在 Settings → Pages 选择 `main / (root)`。Pages 仅支持离线 AI 同伴模式，联机需自运行 `server.js`。

---

## 八、旷野之息式卡通渲染升级（2026-12-23）

- 调研 GitHub：直接复刻《旷野之息》cel 着色器的 `daniel-ilett/shaders-botw-cel-shading`（MIT，121★，Unity URP）；浏览器端可借鉴 `Kenton-GMI/sakura-crossing`（MIT，580★，纯 Three.js 程序化赛璐璐）、`nicksonthc/ghibli-threejs`、`Jasbenben/cel-toon-3d`、`xymeow/three-anime-style` 与 `Keeno-Corp/paprika3d` 的 `ghibli-anime` 技能规范（MIT）。仅借鉴算法与参数，全部场景/角色程序化自绘，不含任天堂素材。
- 新增 `js/toon.js`（`XS_TOON`）：对 Three.js r149 `MeshStandardMaterial` 用 `onBeforeCompile` 注入两档 cel 阴影带、冷蓝紫阴影色、暖光补色、顶点风摆、背光透射 SSS 与轮廓光；深暖棕背面外扩墨线 `inkMaterial`；三色渐变 + 银边手绘积云材质；共享 `U.time` / `U.sunDir` uniforms。
- `js/world.js`：三段渐变天空 + 地平线雾色逐帧同步 + 三 lobe 太阳光晕 + 飘移积云；地形手绘斑驳色带与 cel 光照；三层伞形松冠、三团蓬松枫冠、顶点色苔石、约 2400 簇风吹草甸（手机 1300）；建筑/领奖台墨线、路边建筑侧移 13.5 单位避免挡视线；曝光 0.98、环境光 ×0.78 强化明暗对比。
- `js/characters.js`：生肖角色套用 cel 阴影带与更细腻的深暖棕描边；资源版本号升至 `?v=20261223g`。
- 验证：全部 JS 语法通过；Edge 无头 1280×820 与 390×844 实测 0 JS 错误、无滚动溢出，cel 明暗、墨线、草甸与积云均可见。

---

## 九、魔兽奇幻版重做（2026-12-23，独立目录 `xiangshan-climb-wow/`）

- 需求：复制原版另起新版本（原 `xiangshan-climb-3d/` 保持不动），参考 GitHub 上 3D 魔兽世界画质重做；人物更卡通；每次「稳步攀登」交替播放「走 5 步 ↔ 蹦 3 步」。
- 调研参考：`levy-street/world-of-claudecraft`（MIT，2380★，Three.js 仿经典 WoW 网页 MMO），借鉴其 `terrain_palette.ts`（`BIOME_PALETTE` / `ROCK_SLOPE_START` / `TERRAIN_TONES`）、`outdoor_biome_presets.ts`（`BIOME_FOG` / `BIOME_LIGHT`）、`outdoor_light_rig_core.ts`（强太阳 2.25–2.65 + 弱半球 0.27–0.9）、`cel_shading_core.ts`（cel 两/三档、墨线、饱和度 1.12）。不搬运任何暴雪素材，全部程序化自绘。
- `js/toon.js`：墨线 `0x2f211c`；`patch()` 默认 `edge 0.46 / soft 0.022 / shadowTint 0x5a73c8 / saturation 1.14 / shadowFloor 0.30`；`xsShadeBand` 亮部增益 `mix(shadowFloor, clamp(1/max(ndl,0.24),1,1.48), lit)`；`#include <output_fragment>` 前按亮度做饱和度提升（`uToonSat`）。
- `js/world.js`：新增 WoW 色板 `WOW` 与 `wowTone()`（HSL 饱和 ×1.5、亮度 ×0.8 补偿 ACES 提亮）、`wowMat()`；`tStd()` 默认 `WOW_TOON`；远山蓝调渐层；`makeSky` 天空色与 `WOW.sky*` 混合、15 组大积云；地形顶点色、岩石坡度阈值 `smoothstep(0.95,2.25,slope)*0.86`、雪 `0xe6eef4`、水 `0x1f86cc`；`buildForest` 深饱和秋叶/松树/草甸调色板 + 约 260 簇野花；新增 `buildWowProps()`：2 座风车塔（旋转桨叶）、5 串彩旗、7 盏魔法路灯、3 处发光水晶簇、2 座石拱门（仅首盏路灯与首处水晶带 PointLight 控开销）；`updateScenery` 驱动风车/彩旗/水晶脉动；`applyWeather` 改为 WoW 光比（晴 sun 1.92 / hemi 0.52 / fog 0.0040 / bg `0x5c9cd6`，云 1.46/0.55，风 1.50/0.53，雾 0.86/0.64，雨 0.76/0.55 及四类灾害色）；`applyTime` 天空/太阳色同步 WoW 色板；建筑红墙金顶蓝瓦；曝光 0.96；`setTeammates` 起步伙伴按 `3 + (i*3.1)%30` 沿山道错开；新增 `playLocomotion(mode)`（`locoState` 交替 walk↔hop，步数 5/3）并导出 `XS_WORLD.playLocomotion / getLocomotion`。
- `js/characters.js`：`OUTLINE 0x2b1e19`；`satColor()` 饱和 ×1.45 / 亮度 ×0.86；墨线外扩 1.075；脸部眼睛/瞳孔/高光/腮红加大；主角新增红披风（`capePivot`，金边 + 金扣）、头部放大 1.10、名牌缩为 1.8×0.48；新增 `playLocomotion(group, mode, steps, now)` 与 `animateBurst()`：walk 摆臂迈步（0.27s/步 ×5，body 前倾 + 披风摆），hop 腾空收腿举臂（0.40s/步 ×3，`lift 0.58`，披风飘起）；`animate()` 优先执行 `p.loco`，坐姿清空 `p.loco`。
- `js/main.js`：`doAdvance()` 中 `paceId === 'steady'` 时调用 `W.playLocomotion()`（在 `E.advance` 之前）。
- `index.html`：标题/首页文案改为「魔兽奇幻版」，资源版本号 `?v=20261223x`。
- 验证：Node 单测（vm 加载 zodiac/toon/characters）walk 5 步摆幅 0.85、hop 3 次腾空最高 1.58；Edge 无头 1024×680 CDP 实测：`screen playing`、`toon true`、连续 6 次稳步 `loco` 依次 walk/hop/walk/hop/walk/hop（自动处理事件弹窗与景点浮层），0 JS 异常（仅 favicon 等 404）；慢速时钟抓帧确认走路摆臂与蹦跳腾空姿态，调色修正后画面不再泛白。
- 状态：本地预览 `http://127.0.0.1:8100/index.html`；原版 `xiangshan-climb-3d`（`b399d56`）、线上链接与 GitHub 仓库均未改动，待用户确认后再决定推送新仓库或发布。

## 十、线上更新（2026-12-23 20:0x）

- 将线上分享链接 `https://beijing-mountain-climb-3d.app.workbuddy.host/?sharecode=OH7GEQEE2S` 更新为魔兽奇幻版（原应用绑定目录为 `xiangshan-climb-3d`）。
- 流程：先把原版完整备份到 `backups/xiangshan-climb-3d-20261223-1940/`（22 文件，不含 .git；git 另有 `b399d56` 与标签 `backup-20261223`）→ 临时把 `xiangshan-climb-wow/` 内容拷入 `xiangshan-climb-3d/` → `workbuddy_sites_deploy` 发布（`language: static`、`domainPrefix: beijing-mountain-climb-3d`）→ `git -C xiangshan-climb-3d checkout -- .` 还原原版目录（已确认 `git status` 干净、停在 `b399d56`、版本号 `20261223g`、无 `WOW_TOON`）。
- 核验：线上 index 标题为「…魔兽奇幻版…」、资源版本 `?v=20261223x`；带分享 referer 拉取 `js/world.js|characters.js|toon.js|main.js` 均为 200，MD5 与本地 `xiangshan-climb-wow/` 完全一致。
- 注意：应用仍绑定目录 `xiangshan-climb-3d`，日后若直接部署 `xiangshan-climb-3d` 会把线上覆盖回原版；要再更新魔兽版线上，需重复本次「临时自 wow 拷入 → 发布 → git 还原」流程，或届时把线上切回原版。静态托管仅离线 AI 同伴模式，12 人联机仍需自运行 `server.js`。

---

## 十一、二维码署名 · 100 人联机 · 倒地生肖 · 生肖削弱重校准（2026-12-23 晚）

- 首页署名：`index.html` 的 `.home-credit` 改为「二维码 + 文案」卡片，新增 `qr-share.svg`（Python `qrcode` 库离线生成，Version 5 / ECC M / 37 模块 + 3 模块静区，43×43 viewBox，路径游程压缩，约 5KB），指向 `https://beijing-mountain-climb-3d.app.workbuddy.host/?sharecode=OH7GEQEE2S`，桌面 86px、手机 62px，可点击跳转。
- 十二生肖削弱（`js/zodiac.js`）：所有天赋约减半——鼠 0.96/0.98、牛 0.92/+2、虎 0.95/0.12、兔 1.12/0.98、龙 0.16/+2、蛇 0.90/0.98、马 +1.5/0.97、羊 +3/0.8、猴 +1/+2、鸡 0.95/0.985、狗 1.15/0.08、猪 0.91/+2。
- 难度重校准（`js/mountains.js` 的 `levelMul`，模拟器 `xs_recal.js` N=3000 二分）：香山 1.136、灵山 0.984、大海坨 0.95、百花山 0.959、云蒙山 0.987、妙峰山 0.967、莲花山 1.073、莽山 1.12、西山 1.235、鹫峰 1.145、百望山 1.51、景山 1.656、八达岭 1.118、慕田峪 1.044；休整上限不变（香山/莲花山/莽山/西山/鹫峰/百望山/景山/八达岭 1 次；妙峰山/慕田峪 3 次；云蒙山 4 次；灵山/百花山 5 次；大海坨 8 次）。
  - 最终核验（`xs_verify_all.js` N=6000/山）：香山 35.3%（目标 35%），其余 18.9%–21.1%（目标 20%），最大偏差 1.1%；同难度无限休整对比：香山 55.5%、莲花山 64.3%、莽山 66.4%、西山 62.3%。
- 100 人联机：`server.js` `MAX_PLAYERS = 100`、`broadcastPlayers` 250ms 合并节流（`room.broadcastTimer`）、满员报错「房间已满（最多 100 人）」、玩家快照新增 `downed` 字段；`js/net.js` 返回 `maxPlayers`、状态上报带 `downed`；`js/main.js` `refreshTeam` 不再截断到 12 人、在线时 3D 同屏仅保留离自己最近的 24 位；`js/render.js` `renderTeam` 列表最多 12 行（在线且超 12 人时确保自己入列）、`teamCount` 显示「N 人在线 · 展示前 12 位 / 最多 100 人」；文案更新为 100 人（首页 eyebrow、统计块、联机大厅、帮助、netPill、netModeLine）。
- 倒地生肖：
  - `js/characters.js`：`setPose` 支持 `down`；`animate` 新增 `down` 分支（闭眼侧躺、轻微呼吸起伏）。
  - `js/world.js`：新增 `buildFallenZodiacs()` 沿山道 5 处（t=0.16/0.34/0.52/0.70/0.88）摆放侧躺生肖路人（`rotation.order='YXZ'`、`rotation.z=±1.5`），`updateScenery` 驱动呼吸；`setTeammates`/`updateTeammates` 支持同行者 `downed` 状态（离线体力不支或在线失败/倒地玩家侧躺，恢复后自动站起），领奖台状态复位姿态。
  - `js/net.js`：离线 11 位同伴初始 progress 错开（3–29）、新增 `downed/downTicks`；`tickOfflineCompanions` 中倒地 2–3 回合回体力后爬起；触发条件：体力 ≤30（42%）、灾害中体力 ≤52（35%）或山道上 5.5% 崴脚概率。
  - 队伍列表倒地玩家显示 😵 与删除线弱化样式（`.team-row.down`）。
- 版本号：`index.html` 全部资源 `?v=20261223y`。
- 验证：全部 js/server 语法通过；离线同伴单测（28 回合 5 次倒地 / 4 只生肖 / 5 次爬起）；100 人房间压测（100 人加入 413ms、第 101 人 409、100 并发上报 725ms、快照 100 人含 15 倒地）；Edge 无头 1280×820 / 390×844 实测（二维码加载 172×172，桌面卡片 229×104、手机卡片 189×76 不溢出；9 次稳步中 `rat@12`、`rabbit@31` 等倒地生肖出现在队伍列表并侧躺于山道；在线 35 人房间列表显示 12 行含 1 倒地、0 JS 异常，仅 favicon 404）。

## 十二、线上更新（2026-12-23 21:35）

- 把线上分享链接 `https://beijing-mountain-climb-3d.app.workbuddy.host/?sharecode=OH7GEQEE2S` 更新为最新魔兽奇幻版（含二维码署名、100 人联机、倒地生肖、生肖削弱 + 难度重校准）。
- 流程：原版备份到 `backups/xiangshan-climb-3d-20261223-2133/`（22 文件，不含 .git；git 另有 `b399d56`）→ 将 `xiangshan-climb-wow/` 整体拷入绑定的 `xiangshan-climb-3d/` → `workbuddy_sites_deploy` 发布（`language: static`、`domainPrefix: beijing-mountain-climb-3d`）→ `git -C xiangshan-climb-3d checkout -- .` 并删除新增的未跟踪文件 `qr-share.svg` 还原原版（已确认 `git status` 干净、停在 `b399d56`、版本 `20261223g`、无 `100 人在线同行` / `WOW_TOON`、无 `qr-share.svg`）。
- 核验：线上 index 标题、`100 人在线同行`、`qr-share.svg?v=20261223y`、资源版本 `20261223y` 均正确；带分享会话拉取 `js/world.js|characters.js|net.js|zodiac.js|mountains.js|main.js|render.js|toon.js|styles.css|qr-share.svg` 全为 200，MD5 与本地 `xiangshan-climb-wow/` 全部一致。
- 提醒：线上静态托管只运行离线 12 生肖模式；100 人在线房间需本机 `node server.js --host 0.0.0.0` 部署。应用仍绑定 `xiangshan-climb-3d` 目录，后续更新重复「备份 → 拷贝 wow → 发布 → git 还原并清理新增文件」流程。

## 十三、配乐二选一 · 必倒生肖 · 联机倒地可见 · 暴风 · 索道洗手间 · 3% 嘉年华 · 关门补给站（2026-12-23 深夜）

- **配乐二选一（`js/music.js`）**：新增 `track`（`'penta'` 默认原「山野五声」/ `'aotai'` 新增「松林奇趣」），`localStorage['xs_music_track_v1']` 持久化；`setTrack/getTrack/trackName`；参考 `https://www.bilibili.com/toy/aotai` 的实际配乐（`assets/pine-dawn.mp3` 松林环境 + `assets/witch-parade.m4a` 奇趣游行，调研后**未搬运原站音频**），程序化原创「松林晨曲 + 奇趣游行」（簧片 `reed`、拨弦低音 `bassPizz`、钟琴 `glock`、沙锤 `shaker`、号角 `horn`，`PARADE/PARADE_ROOTS/PARADE_CHORDS` 四场景，灾害时半音下行）；声音面板新增 `#musicTrackBtns`（🎋 山野五声 / 🎪 松林奇趣）。
- **离线必倒规则（`js/net.js`）**：`startOfflineCompanions` 洗牌生成 `offlinePlan = { midId, midDone, lateIds[2], lateDone, ticks }`；`tickOfflineCompanions` 中玩家进度 ≥28% 时 `forceDown(mid, 3, false)`（3 回合后爬起），≥78% 时两位 `forceDown(c, 99, true)` 保持侧躺到本局结束；伙伴在 `lateDone` 前进度封顶 92%；`getOfflinePlan()` 导出。
- **联机失败倒地可见（`server.js` + `js/net.js` + `js/main.js` + `js/render.js`）**：`/api/state` 在 `ended && outcome !== 'summit'` 时置 `downed=true`、记录 `downedAt/failReason` 并首次广播 `notice`「xxx 挑战失败，倒在了 N% 山道旁」；用 `wasDowned` 判断避免客户端同时上报 `downed:true` 时漏播；登顶 / 继续 / 重开时清空 `downed/downedAt/failReason`。`publicPlayer` 增加 `downedAt/failReason`；客户端 `sync()` 上报 `failReason`；`main.js` `finish()` 置 `state.downed/state.failReason`，`refreshTeam` 对倒地者加权优先纳入最近 24 位，`N.on('players')` 用 `notifiedDown` 去重弹 toast；`renderTeam` 在线超 12 人时保证自己 + 倒地者 + 进度前位共 12 行，`teamCount` 显示倒地人数。
- **暴风灾害**：`js/data.js` `DISASTERS` 新增 `gale`（暴风来袭、weight 9、persist 2、minProgress 15、致命选项 `fatal:'gale_blown'`、正确选项「压低重心抓护栏背风慢行」「就近进补给站躲避」）；`engine.js` 标题/说明；`world.js` `weatherParticles.gale` 680 粒横向飞砂、光效、`shake=0.9`、持续晃动、云速 ×6；`music.js` 风声；`styles.css` `body[data-disaster="gale"]` 条纹扫过动画。
- **索道与洗手间**：`js/mountains.js` 新增 `CABLEWAYS`（香山 chair 1400 m/431 m/18 分钟（1982 年北京第一条客运索道，近年停运改造）、云蒙山 gondola 2534.9 m/620 m/8 人吊箱/8 分 02 秒、八达岭 gondola 北线索道、慕田峪 chair 550 m/约 6 分钟到 6 号敌楼）与每山 2 处 `restrooms`（入口游客中心 p:4 + 半山补给点旁）；`data.js` 导出并让 `buildEvents` 对无索道山场移除 `cableway` 事件；`engine.js` `advance` 记录抵达洗手间与索道下站日志；`world.js` `buildCableways()`（上下站房、双股钢索、3 座支架、吊椅/吊箱循环往返）、`buildRestrooms()`；`render.js` `paintMountainDetail` 增加 `md-facility` 索道/洗手间说明。
- **3% 美食嘉年华与补给站 50% 关门**：`CONFIG` 新增 `stationClosedChance:0.5`、`carnivalChance:0.03`、`carnivalSpots`；`state.js` `createState` 生成 `carnival`（候选进度 34–70%，避开补给站 ±8%）、`closedHouses:{}`、`carnivalUsed:false` 与 `nearCarnival(state)`（±6%）；`engine.js` `enterSafeHouse` 首次上门 50% 关门（+3 分钟、记日志、之后本局不可再用），新增 `enterCarnival(state)`（体力/水分/兴致 100、清扭伤与灾害、补给各 +1、+8 分钟、merit +8、`groupBonus=true`）；`main.js` F 键优先嘉年华，`enterCarnival()` 弹窗与 `carnival` 模态分支；`render.js` `renderCarnival`（±9% 提示条）与关门态按钮；`world.js` `buildCarnival()`（入口拱门、4 彩棚摊位、彩旗串、6 簇气球、小摩天轮、暖光，`setCarnival(info)` / `hasCarnival()` / `counts()`）及气球与摩天轮动画。
- **难度重校准（`xs_core.js` 模拟器加入 `closedHouses` 与嘉年华逻辑）**：新 `levelMul`：香山 0.966、灵山 0.89、大海坨 0.883、百花山 0.873、云蒙山 0.883、妙峰山 0.865、莲花山 0.95、莽山 0.994、西山 1.124、鹫峰 1.016、百望山 1.371、景山 1.569、八达岭 0.965、慕田峪 0.954。`xs_verify_all.js` N=6000/山：香山 33.6%（目标 35%），其余 18.7%–20.8%（目标 20%），最大偏差 1.4%（ALL_WITHIN_2PCT）。
- **验证**：全部 15 个 JS 语法通过；单测 `xs_new_test.js` 32 项全过（暴风数据、索道/洗手间、嘉年华 3.05%、嘉年华进入全满、关门 48.2%、离线 1 中段 + 2 终点前倒地 30/30、模拟器对局）；`xs_server_down_test.js` 通过（失败即广播 1 次、快照含 `downed/downedAt/failReason`、重开复活清零）；`xs_room100_test.js` 通过（100 人、101 人 409、快照含倒地）。Edge 无头实测：配乐面板两选项默认 penta、切 aotai 生效且可切回；首页详情香山/云蒙山显示真实索道与 2 处洗手间、景山显示「无客运索道」；`XS_WORLD.counts()` 香山 `cableCars:4, restrooms:2`，嘉年华开/关 `carnival/balloons:6/wheel` 正确；嘉年华提示条 + F 进入全满且用后隐藏；关门站按钮禁用 + F 弹 toast；暴风横幅 🌪、`data-disaster="gale"`；离线 12 生肖列表出现 😵 倒地行；手机 390×844 首页无横向溢出、声音面板在屏内；0 JS 异常（仅 favicon 404）。
- **版本号**：`index.html` 资源 `?v=20261223z`；首页文案、帮助弹窗、`README.md` 同步更新。

## 十四、线上更新（2026-12-23 23:05）

- 把线上分享链接 `https://beijing-mountain-climb-3d.app.workbuddy.host/?sharecode=OH7GEQEE2S` 更新为最新魔兽奇幻版（含配乐二选一、离线必倒 1 + 终点前 2、联机失败倒地可见、暴风灾害、真实索道与洗手间、3% 美食嘉年华、补给站 50% 关门、难度重校准）。
- 流程：原版备份到 `backups/xiangshan-climb-3d-20261223-2303/`（22 文件，不含 .git）→ `xiangshan-climb-wow/` 整体拷入绑定的 `xiangshan-climb-3d/` → `workbuddy_sites_deploy` 发布（`language: static`、`domainPrefix: beijing-mountain-climb-3d`、`appName: 北京名山登顶记3D`）→ `git checkout -- .` 并删除 `qr-share.svg` 还原原版（`git status` 干净、停在 `b399d56`、版本 `20261223g`、无 `100 人在线同行` / `WOW_TOON`）。
- 核验：线上 index 版本 `?v=20261223z`，含「五类灾害 / 松林奇趣 / carnivalBar / musicTrackBtns」；带分享会话拉取 `js/music.js|world.js|net.js|data.js|state.js|engine.js|mountains.js|render.js|main.js|styles.css|server.js` 全部 MD5 与本地 `xiangshan-climb-wow/` 完全一致。
- 提醒：线上静态托管只运行离线 12 生肖模式；100 人在线房间需本机 `node server.js --host 0.0.0.0` 部署。应用仍绑定 `xiangshan-climb-3d` 目录，后续更新重复「备份 → 拷贝 wow → 发布 → git 还原并清理新增文件」流程。

## 十五、新手指导 · 5 步后选难度 · 三档难度（70/30/5）· NPC 同起点 · 自动存档（2026-12-28，先制作未上线）

> 用户本轮要求：第一次开始游戏要有覆盖全部按键的新手指导（箭头指向 + 说明）；必须先走满 5 步、且有走路动作结束之后才弹难度选择框；爬山可选简单 / 中等 / 地狱三档（通过率 70% / 30% / 5%）；NPC 与玩家统一起跑线；要有存档；**「先制作」= 仅本地制作与验证，本轮不更新线上**。线上仍是上一版 `?v=20261223z`，应用仍绑定 `xiangshan-climb-3d`。

- **三档难度数据（`js/data.js`）**：`DIFFICULTIES`（`easy` 🟢 简单 70%、`normal` 🟡 中等 30%、`hell` 🔴 地狱 5%，含描述与 `tone`）、`DIFF_MUL`、`difficultyById(id)`、`diffFactor(mountain, id)`（单山 `m.diffMul[k]` 优先，否则全局 `DIFF_MUL`）。`js/engine.js` `advance` 中 `levelMul *= D.diffFactor(mountain, state.difficulty || 'normal')`；`js/state.js` `createState` 新增 `walkSteps:0 / difficulty:'normal' / difficultyChosen:false`；`settle` 结果新增 `difficulty / difficultyName / difficultyIcon / difficultyRate`。前 5 步按 `normal` 计费，第 6 步起按所选难度计费。
- **走路计数与弹窗时机（`js/engine.js` / `js/world.js` / `js/main.js`）**：`advance` 中仅 `paceId !== 'rest'` 时 `walkSteps++`；`W.playLocomotion()` 返回动画时长（走 5 步 × 0.27s = 1350ms，蹦 3 步 × 0.40s = 1200ms）；`doAdvance` 记录 `locomotionEndAt = Date.now() + animMs`。`maybeScheduleDifficulty(delay)` 取 `max(delay, locomotionEndAt - now + 120)`；到时若 `tutorialActive || R.isModalOpen() || R.isSpotOpen() || !lobbyOverlay.hidden` 则 420ms 后重试。第 5 步若触发事件/灾害/岔路弹窗，则在该弹窗处理完（`applyChoice`）后再排期；第 5 步若是普通步（`res.kind === 'step'`）则直接 `maybeScheduleDifficulty(animMs + 180)`。`doAdvance` 顶部新增守卫：`!difficultyChosen && walkSteps >= 5` 时不再前进，只 `maybeScheduleDifficulty(120)` 尽快弹出，保证未选难度不能走出第 6 步。`showDifficultyModal(isSwitch)` 生成 3 个选项（`diffClass: easy/normal/hell`），`modalMode = 'difficulty'`；`dismissModal` / Esc / 点击遮罩对难度模态一律忽略，只能点选项或按 1 / 2 / 3；`chooseDifficulty(id)` 写入状态、日志、toast、存档。顶部新增 `#diffPill`（`renderDifficulty`：未选显示「⚪ 待选 n/5」或「⚪ 选择难度」，已选显示图标 + 名称，点击重新弹出切换框）。
- **新手指导（`js/main.js` / `index.html` / `styles.css`）**：`TUTORIAL_STEPS` 12 步（稳步 空格/回车、加快 ↑、慢行 ↓、休整 R、补给 1–4、补给站/嘉年华 F、景点手册 M、观景 G、视角 V、声音 P、帮助 H、环顾四周 + 难度说明无目标）；`localStorage['xs_tutorial_v1']='1'` 标记已看，仅首次开始游戏 450ms 后弹出；指导期间 keydown 只响应 Enter/空格/→（下一步）、←（上一步）、Esc（跳过）。`#tutorialLayer` 含 `#tutSpot` 聚光高亮框（`box-shadow: 0 0 0 9999px rgba(12,20,15,.62)`）、`#tutArrow`（`#tutArrowLine` 虚线 + `#tutArrowHead` 三角）与 `#tutCard`。`layoutTutorialStep()` 用目标矩形几何直接定位：光斑 = 目标外扩 7px 并夹在视口内；卡片宽 340（手机 `min(340, vw-24)`），与光斑留 30px 间距；目标下方放得下则 `top = 光斑底 + 30`，否则用 `bottom` 锚定放目标上方（卡片底边恒 = 光斑顶 − 30，不依赖测高）；`drawTutArrow(cardLeft, cardW, startY, sr, below)` 从卡片朝向侧边缘画到光斑边缘（线长 19 + 箭头 11，总长 30）。低帧率时下一帧与 300ms 后再校正一次布局。
- **存档（`js/state.js` / `js/net.js` / `js/main.js`）**：`SAVE_KEY='bj_climb_save_v1'`，`saveGame(state, offline)` 写 `{v:1, at, state, offline}`；`loadGame()` 校验 `v===1`、未结束、`XS_MOUNTAINS.byId` 命中且 `mm.id === mountainId`（`byId` 对未知 id 返回首元素，必须比对 id）、`normalizeState` 补默认字段；`clearGame()`。`net.js` 新增 `exportOfflineState()`（11 位同伴 + `offlinePlan`）/ `importOfflineState(snap)`（恢复后 `emit('players')`）。`main.js`：`saveProgress()` 100ms 防抖（`syncAll` 末尾调用）、`beforeunload` / `visibilitychange` 立即 `doSaveNow()`、`finish()`/`startGame()` 清档；`showHome()` 调用 `updateResumeUI()` 控制 `#resumeBtn`（「📂 继续上次攀登（图标 山名 x%）」）与 `#resumeLine` 摘要；`resumeGame()` 还原山峰、生肖、装备、状态、离线同伴，退出联机、关闭指导、`W.setProgress`、toast「📂 已读取存档」，不因刷新再次弹指导。
- **NPC 同起点（`js/net.js`）**：`startOfflineCompanions` 中 11 位同伴 `progress: 0`（原为 3%–29% 错开），与玩家同一起跑线；中途必倒 1 位 + 终点前必倒 2 位的离线规则不变。
- **三档难度重校准（`js/mountains.js` + 模拟器 `xs_core.js`）**：模拟器支持 `diffMul` 与 `difficulty` 参数，并在 `walkSteps >= 5` 后把 `s.difficulty` 设为所选、`difficultyChosen = true`（与界面一致：前 5 步按 normal，第 6 步起按所选难度）。`xs_cal3_one.js / xs_cal3_all.js`（N=1500 二分）标定每山 `levelMul` → 中等 30%，`diffMul.easy` → 70%，`diffMul.hell` → 5%：

  | 山 | levelMul | diffMul.easy | diffMul.hell | 简单% | 中等% | 地狱% |
  |---|---|---|---|---|---|---|
  | 香山 | 0.987 | 0.718 | 1.308 | 68.5 | 30.3 | 4.5 |
  | 灵山 | 0.848 | 0.705 | 1.285 | 70.8 | 29.9 | 4.7 |
  | 大海坨 | 0.846 | 0.795 | 1.292 | 69.7 | 31.3 | 4.8 |
  | 百花山 | 0.842 | 0.714 | 1.253 | 68.9 | 27.2 | 5.3 |
  | 云蒙山 | 0.853 | 0.75 | 1.297 | 67.6 | 28.3 | 4.2 |
  | 妙峰山 | 0.814 | 0.775 | 1.324 | 69.6 | 31.6 | 5.6 |
  | 莲花山 | 0.899 | 0.71 | 1.297 | 67.6 | 28.8 | 5.4 |
  | 莽山 | 0.941 | 0.77 | 1.317 | 67.6 | 31.4 | 4.5 |
  | 西山 | 1.079 | 0.742 | 1.267 | 69.0 | 27.1 | 5.1 |
  | 鹫峰 | 0.965 | 0.738 | 1.389 | 69.4 | 29.9 | 4.2 |
  | 百望山 | 1.309 | 0.725 | 1.34 | 70.7 | 29.0 | 5.2 |
  | 景山 | 1.517 | 0.8 | 1.209 | 69.2 | 29.2 | 4.9 |
  | 八达岭 | 0.914 | 0.545 | 1.373 | 69.9 | 29.0 | 5.2 |
  | 慕田峪 | 0.902 | 0.665 | 1.444 | 69.6 | 28.9 | 4.6 |

  后两列为 `xs_verify3_all.js` 独立核验（每山每档 N=6000）：简单 67.6–70.8%（目标 70）、中等 27.1–31.6%（目标 30）、地狱 4.2–5.6%（目标 5），最大偏差 2.9 个百分点（西山中等；单次 6000 局抽样标准误约 0.6）。另尝试 `xs_tune_one/all.js` 以 N=6000 割线法精修，23 分钟仅完成 3 座且结果均在采样噪声内（香山参数不变、莲花山/云蒙山约 0.01 级微调），未采纳，保留上表参数。
- **验证**：
  - 语法：`js/*.js` 全部 `node --check` 通过。
  - 单测 `xs_difficulty_test.js` 22/22 PASS：三档数据与 70/30/5、normal 系数 1 与单山覆盖、状态默认值、休整不计步、5 步计数、三档消耗 easy < normal < hell、结算难度字段、11 位同伴全 0% 起点、离线计划存在、存档写入/读取/离线快照/清档/损坏容错/未知山拒绝等。
  - 无头 Edge（1280×760 桌面 + 390×844 手机，`cdp-wow-v4.js`）实测：首次开始弹出指导（step 1/12、`xs_tutorial_v1` 为空）；桌面 11 个有目标步骤与手机 11 步全部 `arrowShown:true`、线长 19px、箭头尖端贴住光斑边缘（间隙 ≤1px）、卡片在屏内且与光斑/目标零重叠、无横向溢出（docW=390）；第 12 步居中无目标；指导完成后标记 `xs_tutorial_v1='1'`。走 1–4 步均不出现难度弹窗（`chosen:false`）。第 5 步立即弹出事件弹窗（如「雷电交加」），处理事件后难度弹窗在走路动画（1350ms）结束后才出现（无头软件渲染帧率极低时实测约 5.8s，逻辑上不早于 `locomotionEndAt+120ms`），弹窗 3 个选项为 简单约 70% / 中等约 30% / 地狱约 5%、当时 `walkSteps:5, difficultyChosen:false`。Esc 与点击遮罩不能关闭；按 `2` 后 `difficulty:'normal', chosen:true`、顶部标签「🟡 中等」、存档 `savedDiff:'normal'`；点顶部标签依次切 地狱 / 简单 / 中等 均生效。第 6 步后自动存档（`walk:6, progress:58, minutes:161, stamina:79, water:85`，含 11 位同伴含 1 位倒地与 `offlinePlan.ticks:6`）；刷新后首页出现「📂 继续上次攀登（🍁 香山 58%）」与摘要；点击继续后 `screen:playing`、不弹指导、不弹弹窗、步数/进度/用时/体力/水分/难度/11 位同伴（含倒地状态）与刷新前逐项一致。体力耗尽结算后存档清空、结算显示「本局难度 🟡 中等（通过率约 30%）」、回首页无继续按钮；第二次开始不再弹指导。全流程 0 JS 异常（仅 favicon 404）。
- **版本号**：`index.html` 全部资源 `?v=20261228b`；首页说明与帮助弹窗已加入新手指导、三档难度、NPC 同起点、自动存档说明。
- **状态**：本地 `xiangshan-climb-wow/` 已完成并验证；**按用户「先制作」要求，未部署线上**（线上仍为 `?v=20261223z`）。日后上线按「备份 `xiangshan-climb-3d` → 拷入 `xiangshan-climb-wow/` → `workbuddy_sites_deploy`（`language: static`、`domainPrefix: beijing-mountain-climb-3d`）→ `git checkout -- .` 并删除新增未跟踪文件」流程执行。

## 十六、全山缆车 · GM 账号（密码 888）· 金币免死与乘缆车（2026-12-28，本地制作未上线未推 GitHub）

> 用户本轮要求：每个山都有缆车；生肖后面多加一个 GM 账号，单独输入密码 888 登录；GM 所有参数全满、无视所有灾难、体力水分时间锁定、可以一直前进（迁建）与加快步伐、可以直接上缆车；每通关一次奖励 1 个金币，金币可免死一次或直接乘坐缆车。本轮未要求「先制作」也未要求更新线上，**仅本地制作与验证，未部署线上、未推 GitHub**；线上仍为 `?v=20261223z`，应用仍绑定 `xiangshan-climb-3d`。

- **14 山缆车数据（`js/mountains.js`）**：`CABLEWAYS` 由 4 座扩为 14 座，每山 1 条 `{name, fromP, toP, side, type:'chair'|'cabin', lengthM, climbM, minutes, note}`：香山索道 22→90 chair 18min、灵山观光索道 18→86 cabin 12min、大海坨高山缆车 16→84 cabin 10min、百花山索道 20→88 chair 12min、云蒙山索道 20→86 cabin 8min、妙峰山索道 18→86 cabin 8min、莲花山缆车 22→88 chair 8min、蟒山观光缆车 20→88 cabin 8min、西山森林缆车 22→86 chair 8min、鹫峰索道 20→86 chair 8min、百望山缆车 24→88 chair 6min、景山观光缆车 25→90 cabin 4min、八达岭北线索道 16→82 cabin 8min、慕田峪索道 12→58 chair 6min。前 4 座为真实索道资料，其余 10 座为游戏内体验缆车。`world.js` `buildCableways()` 本就按 `D.CABLEWAYS` 通用生成站房/钢索/支架/循环吊椅吊箱，无需改动。
- **事件池保护（`js/data.js`）**：随机事件 `cableway`（「索道站的抉择」）加 `only: ['xiangshan','yunmengshan','badaling','mutianyu']`，三档难度标定的随机事件池保持不变（其余 10 山仍可主动按 C 乘缆车）。
- **GM 账号（`js/zodiac.js` / `js/main.js` / `index.html`）**：`GM_ACCOUNT = { id:'gm', name:'GM 管理员', emoji:'👑', tag:'全满 · 无视灾害', password:'888', gm:true, desc, bonus:{} }`；`byId('gm')` 返回它；`avatarSVG('gm')` 返回金色皇冠墨镜头像；`ZODIACS` 仍 12 个（不进入 NPC 列表/排行）。`render.js` `buildZodiacs` 在 12 生肖后追加 `.zodiac-card-gm`（`dataset.zodiac='gm'`，「GM 账号 / 👑 管理员」）；点击→`openGmLogin()` 显示 `#gmLogin`（`#gmPassInput` 密码框、`#gmLoginBtn`、`#gmCancelBtn`、`#gmLoginMsg`）；密码错→「❌ 密码错误，请重新输入」，密码 888→`selectedZodiac='gm'`、`W.setZodiac('gm','')`、toast「👑 GM 账号登录成功…」。keydown 顶部对 INPUT/TEXTAREA 直接返回（密码框 Enter 提交，避免误触快捷键）。
- **GM 状态与规则（`js/state.js` / `js/engine.js`）**：`state.gm=true`、`playerName='GM 管理员'`、体力/水分/兴致 100、merit 999、四种补给各 99、`difficultyChosen=true`（无需选难度）、`minutes` 锁定 0。`engine.js`：`applyEffects` 对 GM 不增不减体力/水分/兴致/时间、不扭伤、无 riskSlip/riskInjury/riskLost；`checkEnd` 除登顶外返回 null；`advance` 中 rest 不限次、rush 不判 fatal、不触发 injuryRisk、跳过灾害持续伤害、`canDisaster` 为 false（不触发灾害）、步末强制 `stamina/water/morale=100, minutes=0, injured=false, disaster=null`；`resolveChoice` 中 `choice.fatal` 对 GM 只写日志返回 resolved；`enterSafeHouse` 无视关门；`enterCarnival` 不加 8 分钟；`useSupply` 不扣数量；`settle` 增 `gm` 字段。GM 不弹难度框（`maybeScheduleDifficulty/showDifficultyModal/chooseDifficulty` 均 `|| state.gm` 返回；`doAdvance` 守卫加 `!state.gm`）。
- **金币（`js/state.js` / `js/main.js` / `js/render.js`）**：`COINS_KEY='bj_climb_coins_v1'`，`loadCoins/saveCoins/addCoins/spendCoins`（负数钳 0，localStorage 跨局持久）。`finish()` 中登顶 `earned=1`，`result.coinsEarned / result.coinsTotal`，结算新增「金币」行「🪙 +1（现有 N 枚）」；首页 `#coinLine`「🪙 金币 × N · 每通关一次 +1，可免死一次或乘缆车」。
- **缆车乘坐（`js/engine.js` `rideCableway` / `js/main.js` `takeCableway` / `js/render.js` `renderCable`）**：普通玩家需 `progress >= cw.fromP - 6 && < cw.toP && !cableUsed && coins>=1`，先 `spendCoins(1)`，`rideCableway` 失败退还；成功 `progress = max(progress, cw.toP)`、`minutes += cw.minutes`、`cableUsed=true`。GM 直接 `rideCableway`：免费、时间锁定、可重复直到超过 `toP`。`#cableBar` 在 GM 时恒显示「👑 GM 直接上缆车 · 免费直达 toP% 上站（时间已锁定）」+「直接上缆车 C」；普通玩家在下站附近显示，金币够→「乘缆车 🪙1 C」可点，不够→禁用「金币不足」。绑定 `#cableBtn` 与 C 键。
- **金币免死（`js/main.js` `handleResult` / `useCoinRevive`）**：所有失败结算改走 `handleResult(result)`：登顶/GM/`reviveUsed`/`coins<1` 直接 `finish`；否则 `modalMode='revive'` 弹窗（Esc/遮罩不可关），选项 1「🪙 使用 1 枚金币免死一次」→ `spendCoins(1)`、`reviveUsed=true`、`ended=false`、`outcome=null`、`fatalOutcome=null`、`downed=false`、体力/水分/兴致 70、解除扭伤与灾害、`minutes>=limit-30` 压到 `limit-45`、`progress>=100` 压到 99；选项 2「不用金币，结束本局」→ `finish(result)`。
- **UI / 指导 / 帮助**：`renderDifficulty` 对 GM 显示「👑 GM 模式」`data-diff='gm'`（disabled）；`renderTeam` 离线含 gm 显示「N 生肖同行 · 👑 GM 加入」；休整按钮对 GM 显示 `∞`「GM · 无限休整 · 数值锁定」且不禁用；`renderResult` 难度行 GM 显示「👑 GM 模式（全满 · 无视灾害）」；`paintMountainDetail` 缆车文案改为「🚡 缆车：名称（下站 x% → 上站 y% · note）」。新手指导新增第 7 步「乘坐缆车 · C」（`sel:'#cableBar', altSel:'#progressPct'`，共 13 步），`tutTarget()` 依次尝试 `[sel, altSel]`；`startGame` 首次指导改为 `tryShowTutorial` 递归重试（遇弹窗/指导/大厅占用 450ms 后再试），避免低帧率下被弹窗错过；GM 局不弹指导、强制离线。`styles.css` 末尾追加 GM 卡片/登录条/金币行/缆车条/`#diffPill[data-diff="gm"]` 及 `@media (max-width:720px)` 紧凑规则。`showHelp` 与首页说明同步加入缆车/金币/GM/操作行。
- **版本号**：`index.html` 全部资源 `?v=20261228b` → `?v=20261228c`（17 处）；`#tutStep` 初值 `1 / 13`。
- **验证**：
  - 语法：`js/*.js` 全部 `node --check` 通过。
  - 单测 `xs_gm_coin_test.js` **37/37 PASS**：14 山缆车字段合法；事件池仅原 4 山保留 `cableway` 事件；金币读写/钳 0/不足拒绝；普通状态默认值；GM 身份/全满/补给 99/自动选难度/minutes 0/merit 999/密码 888/不计入 12 生肖/头像；GM 连续 rush 登顶且从不触发灾害、每步数值锁定、不因陡坡+扭伤+灾害失败、无视致命选项、无限休整、免费从 0% 直达 toP 且时间锁定、超过 toP 拒绝；普通玩家乘缆车到 toP + 加 minutes + 每局 1 次；无缆车直达 100%；存档保留 gm/cableUsed/reviveUsed；普通玩家扭伤 rush 仍 `slip_fall`；金币跨局持久。旧单测 `xs_difficulty_test.js` 仍 22/22。
  - 无头 Edge `cdp-wow-v5.js` 端到端全部通过：首页 13 张卡片（第 13 张 GM）、`#gmLogin` 隐藏、金币行 ×0；点 GM 卡片→登录框出现、选中仍 tiger；密码 123→「❌ 密码错误」；888→`selected:'gm'`、详情显示 GM 描述；开始 GM 局：`gm:true`、体力/水分/兴致 100、`minutes:0`、补给 99×4、`chosen:true`、`diffPill:'👑 GM 模式'` disabled、`#cableBar`「🚡 香山索道 · 下站 22% → 上站 90%」+「直接上缆车」可点、`teamCount`「12 生肖同行 · 👑 GM 加入」、不弹指导；GM 连续 rush 4 步均 `st:100 wt:100 mo:100 min:0 disaster:null`；60% 点缆车→90%、coins 仍 0、`cableUsed:true`；再 rush 登顶→结算「第 1 名」、难度「👑 GM 模式（全满 · 无视灾害）」、金币「🪙 +1（现有 1 枚）」、coins=1；回首页金币行 ×1；普通玩家（tiger）首次开始弹指导（`1 / 13`）、跳过；`saveCoins(2)`；走 3 步到 27% 缆车条「🪙 1 金币乘缆车直达 90% 上站（现有 2 枚）」可点；点缆车→90%、minutes 60→78、coins 2→1、`cableUsed:true`；再走 2 步登顶→coins 2、结算含「🟡 中等（通过率约 30%）」与「🪙 +1（现有 2 枚）」；金币免死：新局 `saveCoins(1); stamina=1` → 走 1 步→弹窗「🪙 金币免死 / 本局即将失败 · 使用金币免死？」两选项、Esc 不能关→按 1→体力/水分/兴致 70、`reviveUsed:true`、coins 0、`ended:false`、`screen playing`→再耗尽直接 `result exhausted` 不再弹窗；`CABLE-14` 14/14 无缺；`JS-ERRORS` 仅 favicon 404。
  - 无头 Edge `cdp-wow-v5b.js` 13 步新手指导布局：`TUTORIAL-SHOWN true`，13 步全部 `arrowShown:true`、线长 19、`tipGap:1`、`cardInView:true`、`cardHitsSpot:false`、`cardHitsTarget:false`、`docW:1280`，第 13 步无目标居中 `arrowShown:false`；`TUT-DONE flag:'1'`；0 JS 异常。截图 `wow-v5-gm-login.png / gm-play.png / gm-result.png / normal-cable.png / revive.png / tut-cable.png` 人工检查均正常。
  - 难度核验（`xs_verify5_xiangshan.log / lingshan.log`，N=1500）：香山 easy 67.8 / normal 30.1 / hell 5.0；灵山 71.1 / 29.4 / 4.6——与上一轮 N=6000 标定（香山 68.5/30.3/4.5、灵山 70.8/29.9/4.7）一致，确认本轮改动未影响三档通过率。
- **状态**：本地 `xiangshan-climb-wow/` 已完成并验证通过；**未部署线上、未推 GitHub**（线上仍为 `?v=20261223z`）。如需上线按「备份 `xiangshan-climb-3d` → 拷入 `xiangshan-climb-wow/` → `workbuddy_sites_deploy`（`language: static`、`domainPrefix: beijing-mountain-climb-3d`）→ `git checkout -- .` 并删除新增未跟踪文件」流程执行。

## 十七、走完 5 步动作 + 1 秒出提示 · 往后退 / 下山离开 · GM 前进无提示与往后倒退（2026-12-28，本地制作未上线未推 GitHub）

> 用户本轮要求：所有生肖包含 GM，点「稳步攀登 / 加快脚步」人物先走 5 步然后等待 1 秒后出现提示；每次出提示多加一个「下山离开」选项；每座山都设缆车、GM 可直接上缆车；GM 前进可以无提示、也可以往后倒退；普通生肖玩家稳步 / 加快时增加「往后退」「下山」提示，下山没有提示。本轮仍**仅本地制作与验证，未部署线上、未推 GitHub**（线上仍为上一版 `?v=20261223z`，应用仍绑定 `xiangshan-climb-3d`）。

- **动作 + 1 秒延迟提示（`js/main.js`）**：新增 `pendingPromptTimer`、`PROMPT_EXTRA_WAIT = 1000`、`cancelPendingPrompt()`、`scheduleAfterWalk(fn, animMs)`。`doAdvance` 顶部守卫 `pendingPromptTimer`（避免动画 + 等待期间重复推进）；`steady / rush` 先 `W.playLocomotion()`（走 5 步 1350ms ↔ 蹦 3 步 1200ms 交替），再 `E.advance()` + `syncAll()`，普通生肖玩家统一经 `scheduleAfterWalk`（`animMs + 1000`）后才弹事件 / 灾害 / 分岔 / 步骤提示或失败免死弹窗；`slow / rest` 保持原即时逻辑。`state.ended` 已由 `settle` 置真时的结算分支单独排期，避免被 `state.ended` 守卫吞掉。`showHome / startGame / resumeGame / finish / applyChoice / descendMountain` 均清理 `pendingPromptTimer`。
- **通用追加选项（`withCommonChoices`）**：每次提示追加「⛰ 下山离开」（`descendChoice`，`descendMountain()` 实现：清理计时器、置 `state.ended/outcome='descend'/downed=false`、同步房间、清存档、`showHome()` + toast「⛰ 已下山离开，返回选山界面」，**无二次确认提示、不计金币**）；推进提示与难度提示额外追加「⬅ 往后退（回退 5%）」（`retreatChoice`，`retreatStep(pct)`：进度 −5%、耗时 +3 分钟、播走路动画、不判失败、不再弹提示）。覆盖 `showEvent / showFork / showDisaster / showDifficultyModal / showStepPrompt / handleResult(免死) / enterCarnival`；`activeChoiceSource` 仍保留原始选项数组，新增选项用自身 `onClick`，数字键 1–9 由 `modalChoices` 直接映射。
- **普通玩家推进提示（`showStepPrompt`）**：无事件 / 灾害 / 分岔的稳步或加快步，动画 + 1 秒后弹「🥾 登山提示 · 走完动作后 1 秒 / 稳步攀登 · 接下来？」三项：1「✅ 继续向上攀登」（若走满 5 步未选难度则随后唤起难度弹窗）、2「⬅ 往后退（回退 5%）」、3「⛰ 下山离开」。
- **GM 前进无提示与往后倒退**：`doAdvance` 中 `isMainAdvance && state.gm && res.kind !== 'result'` 直接 return（仍播走路动画、数值锁定，跳过所有事件 / 灾害 / 分岔 / 步骤弹窗与危险警告）；`N.on('disaster')` 对 GM 直接 `syncAll()` 返回；`renderState` 对 GM 隐藏 `#dangerWarn` 并显示 `#backBtn`。新增 `goBackward()` 与 `retreatStep(6)`，绑定 `#backBtn` 点击及 `←` / `B` 键（GM 专属，进度 −6%、数值锁定、无提示、可反复后退并重新乘缆车）。GM 通关结算不受影响。
- **缆车与金币**：16 节实现的 14 山缆车、GM 免费直接上缆车、通关 +1 金币、免死一次保持不变。
- **UI / 样式 / 指导 / 帮助**：`index.html` 行动卡新增 `#backBtn`（`.gm-back-btn`），首页说明新增「走 5 步等 1 秒提示 / 往后退 / 下山离开 / GM 无提示与倒退」行；`styles.css` 追加 `.gm-back-btn`、`.choice-btn.retreat-choice`（蓝左边框）、`.choice-btn.descend-choice`（橙红左边框）与手机端紧凑规则；新手指导第 1 / 2 / 13 步与 `showHelp` 同步更新；资源版本 `?v=20261228c` → `?v=20261228d`（17 处）。
- **验证**：
  - 语法：`js/*.js` 全部 `node --check` 通过；旧单测 `xs_gm_coin_test.js` 37/37、`xs_difficulty_test.js` 22/22 仍全过（引擎与数据未改动，三档难度标定不受影响）。
  - 无头 Edge `cdp-wow-v6.js`：版本 `20261228d`（15 个脚本、0 旧版）；14/14 山有缆车；GM 稳步 / 加快后 `modalHidden:true`、体力/水分/兴致 100、时间 0、无危险警告，`#backBtn` 显示，按钮倒退 23%→17%、再次倒退→11%、点缆车→90%（金币仍 0，无提示）；普通玩家点击后 200ms 与 1500ms 均无弹窗，保底事件弹窗含 往后退/下山离开（选往后退 9%→4%、16→19 分钟、无额外提示）；难度弹窗 5 项（含 往后退/下山离开），选下山离开直接 `screen:home`、`resumeHidden:true`、无二次弹窗；免死弹窗含 下山离开；0 JS 异常（仅 favicon 404）。
  - 无头 Edge `cdp-wow-v6b.js`（运行时关闭随机事件以测普通步）：稳步点击 200ms 无弹窗，动作 + 1 秒后弹「稳步攀登 · 接下来？」三项（继续 / 往后退 / 下山离开，`retreat:1, descend:1`）；加快脚步触发暴风灾害弹窗同样含 往后退 / 下山离开，点下山离开直接回首页且 toast「⛰ 已下山离开，返回选山界面」；GM 按 `←` 倒退 9%→3%，无弹窗、数值 100/100/100/0；0 JS 异常（仅 favicon 404）。截图 `wow-v6-step-prompt.png`、`wow-v6-gm.png` 人工检查排版正常。
- **状态**：本地 `xiangshan-climb-wow/` 已完成并验证；**未部署线上、未推 GitHub**。上线流程同第十六节。

## 十八、往后退 20% 随机出现 · 本地与 GitHub 双保存（2026-12-28）

> 用户本轮要求：「往回后退20%随机出现」，随后「继续继续 制作好分别保存本地和github」。解读为：把提示弹窗中的「往后退」幅度从 5% 改为 **20%**，且不再每次必现，而是**按概率随机出现**；「下山离开」仍每次提示必有、下山无二次提示；GM 前进无提示与往后倒退保持不变。本轮**同步保存本地（开发目录 + 线上绑定目录）并推送 GitHub**，未要求更新线上站点（故未执行 sites deploy，线上分享链接仍为上一版）。

- **核心改动（`js/main.js`）**：
  - 新增常量 `RETREAT_PCT = 20`（普通玩家提示中「往后退」回退 20%）、`RETREAT_CHANCE = 0.35`（每次提示 35% 概率随机出现该选项）。
  - `withCommonChoices(choices, opts)`：`if (opts.retreat && Math.random() < RETREAT_CHANCE)` 才追加 `⬅ 往后退（回退 20%）`（`retreatChoice`、`onClick: retreatStep(20)`）；「⛰ 下山离开」（`descendChoice`、`descendMountain()`）仍无条件追加，保持「每次出提示多一个下山离开、下山没有提示」。
  - `retreatStep(pct)` 默认回退幅度改为 `state.gm ? 6 : RETREAT_PCT`；普通玩家耗时 +3 分钟、不判失败、无额外提示，进度下限钳 0；GM 按钮 / ← / B 键仍为 −6% 且数值锁定。
  - `showStepPrompt` 文案、新手指导第 1 / 13 步、`showHelp`、`index.html` 首页说明、`README.md` 操作表同步更新为「随机出现往后退 20%」。
  - `index.html` 全部资源版本号 `?v=20261228d` → `?v=20261228e`（17 处）。
- **验证**：
  - `node --check js/*.js` 全过；旧单测 `xs_gm_coin_test.js` 37/37、`xs_difficulty_test.js` 22/22 全过（引擎与数据未改动，三档难度不受影响）。
  - 无头 Edge `cdp-wow-v7.js`：版本 `20261228e`（15 个脚本、0 旧版）；14/14 山有缆车；关闭随机事件与灾害后连续 10 次稳步推进，提示中「⬅ 往后退（回退 20%）」出现 3 次、未出现 7 次（随机性确认），每次均含「下山离开」；点击后退时进度 27%→7%（−20%）、耗时 +3 分钟、无额外弹窗（另两次 16%→0%、9%→0% 为触及 0% 下限钳位）；GM 快速前进无弹窗，点「往后倒退」14%→8%，数值保持 100/100/100/0；0 JS 异常（仅 favicon 404）。截图 `wow-v7-retreat20.png` 人工检查排版正常。
- **保存**：本地 `xiangshan-climb-wow/` 与 `xiangshan-climb-3d/` 同步为 `?v=20261228e` 完整版；`xiangshan-climb-3d` 提交（`a7877ba`）并推送 `origin/main`（GitHub 仓库 `tanghaicheng008/xiangshan-climb-3d`）。线上分享链接本次未重新部署。

## 十九、中国名山登顶记 · 全国 31 省 323 座名山 · 三山五岳专区 · 索道 20% 开放 · 长度×2 · 弹窗 50% · 清新微风 · GM 直达山顶（2026-12-28）

> 用户本轮要求原文：「索道随机开放20% 主界面魔兽奇幻画风的文字改为休闲画风  魔兽奇幻版文字改正奇幻版 北京再加一座城 阳台山，然后31个省都加入选择 每个省从网上找排名前十的山加入数据库 名称改为中国名山登顶记 把三山五岳单独做出来 选开  卡通人物也是显示6个剩下折叠起来 所有山的长度增加一倍时间 弹窗几率50% 音乐再增加一个清新的音乐 GM账号增加火车 汽车 飞机 火箭 直接上山顶」。按上一轮约定「制作好分别保存本地和github」同步本地开发目录、绑定目录与 GitHub（未要求更新线上站点，线上分享链接本次未重新部署）。

### 1. 数据库扩展（323 座）
- **改名**：`index.html` 标题 / 品牌 / h1 / `#homeEyebrow`、`server.js` 启动标题、`js/data.js` 注释均改为「中国名山登顶记 3D · 奇幻版」；「魔兽奇幻画风」→「休闲画风」，「魔兽奇幻版」→「奇幻版」（页面 `body.innerText` 已无「魔兽」）。
- **北京新增阳台山**（`js/mountains.js`）：`id:'yangtaishan'`，海淀区苏家坨，1276 m，`group:'beijing'`，8 处景点（大觉寺 / 古香道 / 金山寺 / 骆驼石 / 金山庵 / 古香道中北道 / 阳台山草甸 / 阳台山主峰）、3 座补给站、`CABLEWAYS.yangtaishan` 阳台山观光索道（20%→86%，吊椅，1200 m，爬升 640 m，约 10 分钟，注「每局 20% 概率开放」）。
- **三山五岳独立专区**（`js/mountains_cn.js` 新建）：`SANYUE_DEFS` 8 座独立详细路线（`sy_huangshan` 黄山 1864.8、`sy_lushan` 庐山 1473.4、`sy_yandangshan` 雁荡山 1108、`sy_taishan` 泰山 1532.7、`sy_huashan` 华山 2154.9、`sy_hengshan` 衡山 1300.2、`sy_hengshanbei` 恒山 2016.1、`sy_songshan` 嵩山 1491.7），每座 8 景点（含正文 / 旁白）+ 3 补给站 + 缆车 + 2 洗手间，`group:'sanyue'`。
- **全国 31 省各 10 座（北京复用北京 15 座）**：联网检索整理 31 省（含港澳台外的 31 个省级行政区：京津沪渝 + 23 省 + 5 自治区）常用名山清单写入 `PROVINCES`，`buildProvinceMountain()` 统一生成 30 省 × 10 = 300 座（`group:'province'`，`id` 为省代码 + 序号，如 `sc1` 贡嘎山、`xz1` 珠穆朗玛峰、`xj1` 乔戈里峰、`sd1` 泰山、`sn1` 太白山），每座含 8 景点（`LM_TPL` 模板：山门 / 石阶古道 / 半山亭 / 溪谷栈道 / 云海观景台 / 古刹遗址 / 登顶石阶 / 主峰）、3 补给站、`makeCableway` 缆车（下站 18–26%、上站 84–88%、备注每局 20% 概率开放）、2 处洗手间。导出 `M.SANYUE / M.PROVINCES / M.PROVINCE_MOUNTAINS / M.GROUPS`，`M.count = 323`（15 + 8 + 300）。
- **首页统计**：`main.js bind()` 按 `M.LIST` 实时计算并写入 `#statMountains` 323 / `#statSpots` 2584 / `#statStations` 969。

### 2. 规则改动（`js/data.js` / `js/state.js` / `js/engine.js`）
- **索道随机开放 20%**：`CONFIG.cableOpenChance = 0.2`；`state.js createState` 增 `cableOpen: isGm ? true : (Math.random() < 0.2)`；`normalizeState` 旧存档缺省 `cableOpen = true`；`engine.rideCableway` 开头 `!state.gm && state.cableOpen === false` 拒绝；`main.takeCableway` 先判断并 toast（不扣金币）；`render.renderCable` 增「🎲 今日索道未开放（每局 20% 概率随机开放，本局暂停运营）」分支并禁用按钮。
- **所有山长度 ×2 / 时间 ×2**：`CONFIG.lengthMul = 2`；`data.setMountain` 动态 `closeMinute = startHour*60 + Math.round(450 * lengthMul)`（08:00 → 23:00）；`engine.advance` 每步进度经 `applyEffects` `/lengthMul`，体力 / 水分单步消耗 `/lengthMul`（总预算不变），`timeCost` 不变（整体用时翻倍）；`engine.settle` 时间奖励 `28 - minutes / (12 * lengthMul)`；`applyEffects` 的 `e.progress` 同样 `/lengthMul`（注意：`advance` 中不可再次除，修复过一次重复缩放导致进度仅 2.3%/步的问题）；极高海拔钳位 `effTopAlt = min(topAlt, 2303)`、`gainAlt = min(1400, …)`（>2303 m 峰按北京最高峰同档计费）；**灾害与天气按等效步数**：`(steps % lengthMul === 0)` 才掷灾害、冷却 `disasterCooldown * lengthMul`、`weatherShiftEvery * lengthMul`（灾害持续步数仍为 `dis.persist`），保持里程节奏与难度。
- **弹窗概率 50%**：`CONFIG.eventChance 0.54 → 0.5`、`guaranteedEventSteps: [2,5,8,11] → []`。
- **GM 四交通工具直达山顶**：`engine.js` 新增 `GM_TRAVEL`（train 火车 / car 汽车 / plane 飞机 / rocket 火箭）与 `travelToSummit(state, kind)`（仅 GM；`state.progress = 100` → `checkEnd` → `settle` → 返回 `result`），导出 `travelToSummit / GM_TRAVEL`；`main.gmTravel(kind)` 处理 toast / 动画 / `handleResult`，绑定 `#gmTravelBar .gm-travel-btn`，`render.renderState` 按 `state.gm` 显隐该栏；`index.html` 行动卡新增 `#gmTravelBar`（🚄 火车 / 🚗 汽车 / ✈️ 飞机 / 🚀 火箭）。

### 3. 界面（`index.html` / `styles.css` / `js/render.js` / `js/main.js`）
- **分组选山**：选山区新增 `#mountainTabs`（🏙 北京 · 15 座 / ⛩ 三山五岳 · 8 座 / 🗺 全国 31 省 · 315 座）与 `#provinceRow`（`#provinceSelect` 31 项，仅省份分组显示）；`main.js` 增 `mountainGroup / mountainProvince`、`mountainsNav() / mountainsInView() / pickMountainGroup() / pickProvince()`，`selectMountain(id, keepGroup)` 支持保持省份视图（修复「切到全国 31 省后默认北京复用北京 15 座导致分组被山自身 `group:'beijing'` 覆盖、省份下拉被隐藏」的问题）；`resumeGame` 恢复山的分组；`render.buildMountains(selectedId, onPick, nav)` 重建标签与省份下拉并过滤列表。
- **生肖折叠**：`render.buildZodiacs` 默认只渲染前 6 只 + 全宽虚线按钮 `.zodiac-more-btn`「展开其余 6 个 / 还有 6 个生肖」+ GM 卡片；选中后半区生肖自动展开；`styles.css` 新增 `.zodiac-more-btn` 等样式。
- **GM 交通栏 / 配乐三选一 / 移动端**：`styles.css` 追加 `.mountain-groups / .m-group-btn / .province-row / .gm-travel-bar / .gm-travel-title / .gm-travel-btn / .sp-modes--three` 及 `@media (max-width:720px)` 规则；`#musicTrackBtns` 改 `sp-modes sp-modes--three` 增加「🌿 清新微风」；`main.bindSoundPanel` toast 区分三首配乐。
- **文案**：`showHelp`、首页 `home-note`、`#homeEyebrow`、指导与帮助同步本轮规则（23:00 清场、长度×2、弹窗 50%、索道 20% 开放、GM 直达交通工具、三首配乐、31 省 + 三山五岳）。
- **版本号**：`index.html` 全部脚本 `?v=20261228e → ?v=20261228f`（并新增 `js/calibration.js`，共 17 个带版本脚本）；样式 `styles.css?v=20261228f → styles.css?v=20261228g`（配乐三按钮防截断微调）。

### 4. 第三首配乐「清新微风」（`js/music.js`）
- 新增 `FRESH / FRESH_ROOTS / FRESH_CHORDS` 与 `playStepFresh(i, t)`（D 大调明亮底色；home/rest/station 为玻璃铃音 + 竹笛 + 轻拨弦 + 轻沙锤；climb 为「山间徐行」；summit 为铃音 + 竹笛 + 柔和号角；disaster 为薄雾微雨小调铃音）；新增空灵音色 `glass(freq, t, dur, vol)`；`beatDur()`、`schedule()`、`setTrack()`（白名单 `aotai / fresh / penta`）、`trackName()`（清新微风）、`preview()`（玻璃铃音动机）、localStorage `xs_music_track_v1` 读取与保存均支持 `fresh`。

### 5. 三档难度重新校准（`js/calibration.js`）
- 因新规则（长度×2、弹窗 50%、无保底事件、灾害等效步数、走满 5 步后选难度）改变各档实际消耗占比，旧 `levelMul / diffMul` 标定失效（摸底：北京 15 座简单 78–94%、中等 33–54%、地狱 4–13%；新建三山五岳与省份山偏难：如泰山简单 35%、中等 3%）。
- 校准工具（临时脚本，不入库）：`xs_core.js` 模拟器同步新公式（`/lengthMul`、`effTopAlt`、`gainAlt` 钳位、时限 `450*lengthMul`、载入 `mountains_cn.js` 与 `calibration.js`）；`xs_cal_v8.js` 7 进程并行逐山标定（首轮 240 局 / 档，二分 `levelMul`→中等 30%、`diffMul.easy`→简单 70%、`diffMul.hell`→地狱 5%），共 323 座耗时约 21 分钟，全库平均 70.0 / 30.0 / 5.3；`xs_refine_v8.js` 对偏差较大的 92 座在 ±15% 邻域用 520 局 / 档精修，精修后全库平均 **70.1 / 30.1 / 5.2**，无一座偏差超过 10 / 10 / 6 个百分点。
- `xs_gen_calibration.js` 生成 **`js/calibration.js`**（323 项 `id: [levelMul, easy, hell]`，在 `mountains_cn.js` 之后、`data.js` 之前加载，整表覆盖 `M.byId(id).levelMul / diffMul`），并同步回写 `js/mountains.js` 北京 15 座与 `js/mountains_cn.js` 三山五岳 8 座定义中的 `levelMul / diffMul`。
- 生产校准表复核（每山每档 560 局）：北京 15 座 简单 67.9–77.9% / 中等 23.9–43.4% / 地狱 3.0–8.4%；三山五岳 8 座 简单 64.6–72.7% / 中等 22.9–37.5% / 地狱 3.4–7.7%；省份抽样 12 座平均 69.3 / 30.6 / 4.4%。精修后重点复核（每山每档 700 局）：香山 71.7/33.1/6.9、百花山 72.1/33.9/6.0、灵山 70.7/34.7/3.1、八达岭 75.4/35.4/7.0、阳台山 72.3/22.4/4.4、黄山 67.9/31.4/7.4、庐山 70.6/29.7/8.0、泰山 73.4/30.0/7.1、贡嘎山 71.6/36.0/6.6、珠穆朗玛峰 68.1/32.1/5.7。

### 6. 验证
- **语法**：`js/*.js`、`server.js` 全部 `node --check` 通过。
- **单测（临时脚本）**：
  - `xs_round19_test.js` **41/41**：323 座结构（8 景点 / 3 补给站 / 缆车 / 洗手间 / 地形 / 难度字段）、阳台山 1276 m、三山五岳 8 座、31 省 30×10、配置（`eventChance 0.5`、`guaranteedEventSteps []`、`lengthMul 2`、`cableOpenChance 0.2`、`closeMinute 1380`）、长度×2（单步进度 9→4.5、体力消耗 ×0.5、单步用时不变）、索道开放率 20.8%（n=600）、GM 恒开放、未开放拒绝 / 开放可乘、旧档缺省开放、弹窗率 50.8%（n=3000）、GM 四种交通工具在香山 / 黄山 / 珠穆朗玛峰 / 阳台山均直达山顶且普通玩家被拒、清新微风配乐切换 / 命名 / 持久化 / 未知回退。
  - `xs_gm_coin_test.js` 更新为 323 座并新增「索道未开放被拒、GM 恒开放」后 **39/39**；`xs_difficulty_test.js` **22/22**。
- **无头 Edge `cdp-wow-v8.js`**（1360×900 桌面 + 390×844 手机）：
  - 标题「中国名山登顶记 3D · 奇幻版 · 全国 31 省名山 · 三山五岳 · 十二生肖卡通」，`hasWarcraft:false`，`?v=20261228f` 17 个脚本、0 旧版，统计 323 / 2584 / 969，分组标签 3 个，默认北京 15 座含阳台山。
  - 三山五岳：8 座（黄山 / 庐山 / 雁荡山 / 泰山 / 华山 / 衡山 / 恒山 / 嵩山），选黄山详情 1864.8 m、`mountainPill` 更新；省份视图：省份下拉显示（`rowHidden:false`）31 项（北京→新疆），选四川 10 座（贡嘎山…西岭雪山）、选西藏 10 座（珠穆朗玛峰…冈仁波齐峰，8849 m）；回北京 15 座选阳台山：路线 8 站「大觉寺 / 古香道 / … / 阳台山主峰」。
  - 生肖折叠：折叠 6 只 + 折叠条 + GM（共 8 张卡）；展开 12 只 + 折叠条 + GM（14 张）；再收起回到 8 张；展开后选「龙」保持展开并选中。
  - 配乐面板 3 首，切「清新微风」后 `getTrack()='fresh'`、`trackName()='清新微风'`、`localStorage xs_music_track_v1='fresh'`、toast「🎵 已切换配乐：清新微风（空灵玻璃铃音 + 竹笛 + 轻拨弦的清晨山野）」。
  - GM 登录 888 后 `gm:true`、`cableOpen:true`、`#gmTravelBar` 显示且 4 个按钮可见；依次点 🚄 火车 / 🚗 汽车 / ✈️ 飞机 / 🚀 火箭 均 `screen:result`、`outcome:summit`、进度 100、标题「登顶阳台山！🥇 第 1 名」、金币 +1、toast 对应「已乘「火车/汽车/飞机/火箭」直达山顶（GM 专属）」；结算页「再爬一次」可继续 GM 局。
  - 普通玩家（虎）：`gm:false`、`#gmTravelBar` 隐藏；首次稳步推进 0%→4.5%（长度 ×2 生效）。索道未开放时调 `takeCableway()` toast「🎲 今日索道未开放（每局 20% 概率随机开放），本局请徒步登顶」、进度不变、金币不扣、`cableUsed:false`；改为开放后 toast「🚡 已乘「黄山观光索道」到达 85% 上站（已消耗 1 枚金币，剩余 4 枚）」、进度直达 `toP`、用时增加、`cableUsed:true`。
  - `JS-ERRORS` 仅 favicon 404（`/favicon.ico` 经 curl 验证 404）与沙箱无外网导致的 jsdelivr 统计脚本 `ERR_CONNECTION_CLOSED`，无应用 JS 异常。截图 `wow-v8-sanyue.png / province.png / sound.png / gm-travel.png / gm-rocket-result.png / zodiac-section.png / zodiac-section-expanded.png / mobile.png / mobile-province.png` 人工检查排版正常（分组标签、省份下拉、三首配乐、生肖折叠条、GM 交通栏、手机端换行均正常）。
- **文档**：`README.md` 全面改写为「中国名山登顶记 3D · 奇幻版」，`PROJECT_RECORD.md` 增加本第十九节；工作日志 `.workbuddy/memory/2026-12-28.md` 追加。

### 7. 保存（2026-12-28 / 29）
- **本地**：`xiangshan-climb-wow/` 为完整开发版；已整目录同步到 GitHub 绑定目录 `xiangshan-climb-3d/`。
- **GitHub**：功能提交 `754c501`（`feat: 中国名山登顶记 · 31 省 323 座名山、三山五岳专区、索道 20% 开放、长度×2、弹窗 50%、清新微风配乐、GM 四交通工具直达山顶（全库难度重校准）`，14 个文件，+1338 / −117，新增 `js/mountains_cn.js`、`js/calibration.js`）已推送 `origin/main`（`git ls-remote origin HEAD` 核对为 `754c501`）；推送途中有一次代理 502 瞬时失败，重试后成功。
- **收尾小修**：`.sp-modes--three` 改 `grid-template-columns: repeat(3, minmax(0, 1fr))`、`.sp-mode` 加 `padding: 7px 1px; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis`，桌面 1360 / 手机 390 宽度下三首配乐按钮「山野五声 / 松林奇趣 / 清新微风」均完整显示（放大截图 `wow-v8-sound-zoom.png` 复核；此前因 3 等分列被内容撑开导致「清新微风」右侧被裁）。
- **线上分享链接**：本次未重新部署（用户未要求，线上仍为上一版）。

## 二十、真实营地与雪山 · 高海拔协作提示 · 雪崩暴风 · GM 交通特效 · 360° 环绕 · 金币与逐级解锁（2026-12-29）

### 1. 需求
- 按现实名山设置中途营地（如喜马拉雅第一营地 / 第二营地），超过 6000 m 开始考虑吸氧；有雪山的雪山就白雪茫茫；红叶只给现实中的红叶名山（香山、西山、鹫峰、百望山、八达岭 / 慕田峪），喜马拉雅等雪山不能有红叶；新增雪崩与暴风；「稳定攀登」提示不再出现。
- GM 火车 / 汽车 / 飞机 / 火箭要有特效，并且和走路一样一步一步前进，最终直接到山顶；GM 往后倒退仍无提示；旁边加入「离开 · 下山」按钮。
- 三首音乐随机播一首；坐缆车要有特效；到达山顶先 360° 环绕旋转再结算。
- 普通生肖独立「下山离开」按钮；爬山成功记录时间与名字。
- 开局只有 1 只生肖，每完成一关解锁一只生肖并提示。
- 31 省雪山为隐藏：登顶 1 次解锁 10 省、2 次解锁 20 省、3 次解锁 30 省，西藏最后（登顶 5 次解锁）。
- 5000 m 以上全部改成雪山；5000 m 以上提示搭帐篷，6000 m 以上提示找向导 1 金币，7000 m 以上提示找夏尔巴人 2 金币，8000 m 以上提示雇佣团队 5 金币。
- 金币系统：登一座山 +1 金币；进山费 5000 m 5 币、6000 m 6 币、7000 m 7 币、8000 m 8 币；5000 m 以上只有中等 / 困难，6000 m 以上只有困难。

### 2. 数据层（`js/mountains_cn.js` / `js/data.js`）
- `TERRAINS.snow` 新主题；`terrainOf(kind,seed,alt)` 按海拔渐变；文件末尾统一规则：`altTop >= 5000` → `theme='alpine'`、`terrain.theme='alpine'`、`snow ≥ 0.9 / 0.94`、`trees ≤ 48 / 24 / 14`、`water=false`、`snowZone=true`（实测 42 座 5000 m+ 全雪、`snow<0.9` 为 0；autumn 主题仅 6 座）；`snowZone: alt >= 3500`。
- 真实营地：`CAMPS`（约 48 座真实雪山营地名与海拔，如珠峰大本营 / 前进营地 / 一号营地 / 突击营地）、`CAMP_ICONS / CAMP_TYPES / CAMP_GRADES / CAMP_SCENES`、`campPlanFor(name, altTop, summitName)`、`buildCampLandmarks`、`buildCampStations`（补给站取 `plan.names[2]/[4]/[6]` + 补给站）；`landmarks[0].icon === '🏕️'` 即高山营地。
- `data.js`：`DIFFICULTIES.hell` 名称改「困难」；新增 `allowedDifficulties(m)`（≥6000 → `[hell]`；≥5000 → `[normal, hell]`；否则全部）、`coinFeeFor(m)`（≥8000 → 8；≥7000 → 7；≥6000 → 6；≥5000 → 5；否则 0）、`isSnowMountain(m)`；`maple_photo / gust / leaf_storm` 加 `autumnOnly` 被 `buildEvents` 过滤；`DISASTERS` 新增 `avalanche`（雪崩，icon 🏔️，persist 2，minProgress 30，weight 9，`snowOnly:true`，`fatal:'avalanche_buried'`），`blizzard` 加 `snowOnly:true`，`gale` 名「暴风来袭」。

### 3. 状态与引擎（`js/state.js` / `js/engine.js`）
- `state.js`：新增 `TOTAL_SUMMITS_KEY='bj_climb_total_summits_v1'`、`ZODIAC_KEY='xs_zodiac_unlocked_v1'`、`PROVINCE_ORDER`（北京…新疆，西藏最后）、`unlockedProvinceCount(total)`（0→0；≥5→31；其余 `min(30, n*10)`）、`unlockedProvinces(total)`、`isProvinceUnlocked`、`loadTotalSummits`（兼容旧记录汇总）、`addTotalSummits(n)`、`loadUnlockedZodiacs`（默认 `['tiger']`）、`saveUnlockedZodiacs`、`unlockNextZodiac()`（按 `Z.ZODIACS` 顺序返回新 id 或 null）；`createState` 增 `altPrompted:{}`、`services:{tent,guide,sherpa,team}`，初始难度按 `allowedDifficulties`；`saveRecord` 的 history / best 写入 `clock`、`playerName`、`zodiacName`。
- `engine.js`：`ALT_THRESHOLDS`（tent@5000 免费、guide@6000 1 币、sherpa@7000 2 币、team@8000 5 币）、`ALT_SERVICES`（折扣：tent 体力 −5%；guide 体力 / 水分 −8%；sherpa −15%；team −20%）、`altitudePromptFor(state)`（仅非 GM 且 altTop ≥ 5000，按首次越过阈值置 `state.altPrompted[id]`）、`altitudeService(state,id)`（经 `S.spendCoins` 扣费）、`oxygenBreak(state)`（alt ≥ 6000：体力 +10、兴致 +3、耗时 6 分钟、`state.oxygenBreaks++`）；`advance` 消耗乘协作折扣、`paceId !== 'rest'` 时先查 `altitudePromptFor` 返回 `{kind:'altitude', altitude: th}`（优先于 fork / 灾害 / 事件）；`settle` 加 `avalanche_buried` 称号与描述；`travelToSummit(state,kind)` 沿用。

### 4. 3D 世界（`js/world.js`）
- 植被 / 粒子按主题（秋红 / 皇园 / 高山 / 森林 / 雪色）与 `crownTopColor`；`applyWeather` 中 `snow.visible = blizzard || avalanche`、`avalanche` 配置 `{fog:0.044,bg:0xd6e2ee,sun:0.82,hemi:0.88,rain:false,leaf:0.06,glow:0.26}`，`applyDisaster` avalanche 抖动 2.4 / blizzard 0.5，`updateParticles` avalanche `wind=16`。
- **缆车乘坐特效**：`playCableRide()` 返回 2600 ms，`cableRide = {t, dur:2.6, car}`；`updateScenery` 中目标吊箱跳过巡航并做 easeInOut 上滑、`buzz = sin(rideU*32)*0.07*(1-rideU*0.4)` 抖动、`rotation.z = sin(rideU*16)*0.18*(1-rideU)`、`shake = max(shake, 0.35*sin(rideU*PI))`。
- **GM 四交通工具（一步一步推进 + 特效）**：`buildTravelVehicles()` 建火车 / 汽车 / 飞机 / 火箭；`W.playTravel(kind, fromPct, durMs)` 设 `travelAnim = {t0, dur, from, segments: rocket 12 / plane 14 / 其余 16, lastSeg}`；**由 `tick()` 的 `requestAnimationFrame` 帧循环按 `clock.elapsedTime` 逐段推进**（无头页面定时器会被节流，不能用 `setTimeout` 链）：`targetProgress = from + (0.992 - from) * (1 - (1 - seg)^1.45)`，每跨一段切 `CH.playLocomotion(hiker, 'walk' | 'hop')` 模拟迈步；飞机螺旋桨旋转 `prop.rotation.x += dt*26`、火箭尾焰随机缩放 / 透明度 + `shake 0.22`、火车 / 汽车车身 `rotation.x = sin(elapsed*18)*0.012`；`rotation.y = atan2(-tan.z, tan.x)`，悬浮高度 plane 1.5±sin / rocket 0.7 / car 0.14 / train 0.1。
- **360° 环绕**：`playSummitOrbit()` 返回 4200 ms，`summitOrbit = {t, dur:4.2, start}`；`updateCamera` 中绕角色转 `Math.PI*2`、`orbitRad` 9.6 → 8.0、`orbitDesired.y = pos.y + 3.4 + sin(orbitP*PI)*2.6`、位置 `lerp(dt*6.5)`、`lookAt(pos + 1.7)`，结束置 null；环绕期间 `hiker.visible` 保持显示。
- `XS_WORLD` 追加导出 `setTravel / playTravel / getTravelKind / playCableRide / playSummitOrbit / isCableRide / isSummitOrbit`。

### 5. 界面与控制器（`index.html` / `styles.css` / `js/render.js` / `js/main.js` / `js/music.js`）
- **高海拔提示（取代「稳定攀登」）**：删除 `showStepPrompt`；新增 `showAltitudePrompt(th)` 弹窗（tag「🏔 高海拔提示 · N m」，选项：协作服务 `🪙 N 金币 · 名称` + 折扣说明、alt ≥ 6000 时「🫁 停下来吸氧休息（免费）」、以及「先不用，继续向上」，`withCommonChoices` 追加可退 / 下山）；`takeAltitudeService(id)`、`useOxygen()`；`doAdvance` 返回 `kind:'altitude'` 时弹窗；`dismissModal` 对 `modalMode === 'altitude'` 仅关闭；快捷键 `O` 吸氧；行动卡新增 `#oxygenBtn`（alt ≥ 6000 且非 GM 显示）、`#descendBtn`（普通玩家独立「⛰ 下山离开」）、`#gmDescendBtn`（GM「⛰ 离开 · 下山」）、`#backBtn`（GM 往后倒退无提示）；`render.renderState` 增加服务状态芯片与吸氧按钮显隐。
- **难度限制**：`showDifficultyModal / chooseDifficulty` 按 `allowedDifficulties` 过滤并校验（altNote 提示「5000 m 以上只有中等 / 困难；6000 m 以上只有困难」）；山卡 `.mc-fee`「🪙 进山 N」，详情 `.md-tags`（雪山 / 进山费 / 可选难度 / 沿途营地）。
- **进山费**：`startGame` 计算 `D.coinFeeFor(m)`（GM 为 0），不足则 toast「🪙 进山费不足…」并回首页，足够则 `S.spendCoins(fee)`。
- **金币与解锁**：登顶 `finish` 时 `S.addCoins(1)`、`S.addTotalSummits(1)`、`S.unlockNextZodiac()`、`S.unlockedProvinces(before / after)` 差异 → 结算页与 toast 队列（`queueToasts`）提示金币 +1、解锁新生肖、解锁省份；`buildMountains` 按 `unlockedProvinces` 过滤省份下拉与山卡，0 解锁时显示 `.grid-locked`（「🔒 待解锁」）；`buildZodiacs(sel, onPick, unlocked)` 未解锁卡片加 `.zodiac-locked` + 🔒 与「登顶解锁」，点击 toast 提示；`paintZodiacs` 默认选已解锁的第一只。
- **360° 环绕 → 结算**：`finish` 中登顶先 `W.playSummitOrbit()`，`finishTimer = setTimeout(finalize, orbitMs + 200)`，`finalize` 再 `W.setPodium / R.renderResult`；`doAdvance / goBackward / descendMountain / showHome` 清理 `finishTimer` 与 GM / 缆车状态。
- **记录名字与时间**：`result.playerName`、`result.clock` 写入记录；`renderResult` 增加「登山者」「🏔 累计登顶」「🎉 解锁新生肖」「🗺 解锁省份 +N」，历史行与最佳行显示名字与用时。
- **三首随机配乐**：`main.randomizeMusic()` 在每次 `startGame` 与页面初始化从 `['penta','aotai','fresh']` 随机 `MU.setTrack` 并同步 `#musicTrackBtns` 选中态（仍可手动切换）。
- **新手指导 14 步**：`TUTORIAL_STEPS` 增 `#descendBtn` 一步，文案改为「困难」、去掉「稳定攀登」提示、提三首随机 / 难度限制 / 解锁 / 高海拔提示 / GM 交通特效；`home-note`、`showHelp`、配乐与生肖标题同步重写。
- `index.html` 资源版本全部升为 `?v=20261229a`；`styles.css` 追加 `.action-extra / .descend-btn / .oxygen-btn / .gm-descend-btn / .mc-fee / .md-tags / .grid-locked / .zodiac-card.zodiac-locked / .zodiac-lock` 及移动端规则；`README.md` 整体重写。

### 6. 验证
- **语法**：全部 JS `node --check` 通过。
- **单测（临时脚本）**：`xs_round20_test.js` **46/46**（deny/allow 难度、进山费映射、雪山与红叶限定、营地计划、雪崩 / 暴风雪天限制、高海拔阈值提示仅首次、服务扣费与折扣、吸氧、金币、生肖与省份解锁顺序、记录名字 / 钟点、角色初始难度、配乐三选一与非法回退）；`xs_difficulty_test.js` **22/22**（「困难」文案修正后）；`xs_round19_test.js` **41/41**；`xs_gm_coin_test.js` **39/39**；回归稳定。
- **无头 Edge `cdp-wow-v8-r20.js`（1360×900）** **19/19**：0 解锁时省份下拉「🔒 待解锁」与 `.grid-locked` 提示、仅 1 只生肖可选、配乐随机、普通玩家独立「下山离开」+ 稳步攀登 4.5% 无稳定攀登弹窗 + 下山返回首页、珠穆朗玛峰进山费不足拦截 / 8 金币扣费成功且初始难度为「困难」、GM 登录后 GM 按钮显示而普通按钮隐藏、火箭特效中、结算前先调用 360° 环绕（4200 ms）、结算 / 历史含登山者 / 用时 / 解锁新生肖 / 解锁省份 10 省、回首页省份下拉 10 项 + 标签「已解锁 10/31」+ 锁定生肖 4 张、0 console 错误（仅 favicon 404）。
- **截图目检**：`r20_home_locked / r20_play_normal / r20_gm_rocket / r20_result / r20_home_unlocked / r20_cable_ride / r20_v_train2 / r20_v_rocket / r20_v_orbit2 / r20_m_home_locked / r20_m_play` 均正常；手机端 390×844 无横向溢出，下山按钮单列整宽。

### 7. 保存（2026-12-29）
- 本地 `xiangshan-climb-wow/` 为完整开发版；已整目录同步到 GitHub 绑定目录 `xiangshan-climb-3d/`（`diff -rq` 确认一致，排除 `.git` / `.workbuddy`）。
- **GitHub**：功能提交 `4c2d4b3`（`feat: 真实雪山营地、高海拔协作提示与吸氧、雪崩/暴风、GM 交通特效分段推进、缆车乘坐特效、360° 环绕结算、金币与进山费、生肖与省份逐级解锁、记录名字与时间`，11 个文件，+1451 / −233）已推送 `origin/main`（推送输出 `2f84f0a..4c2d4b3  main -> main`）。
- **线上**：用 `xiangshan-climb-3d/`（已是新版，发布后未还原）重新部署成功，链接不变 `https://beijing-mountain-climb-3d.app.workbuddy.host/?sharecode=OH7GEQEE2S`（`verified: true`）；`curl` 核对线上 `index.html` 含 `?v=20261229a`、`js/world.js` 含 `playSummitOrbit`。可在「设置—数据管理—应用」中管理该应用。

## 二十一、提示框去下山离开 · 随机后退 10% · 开局装备 · 难度不写通过率 · 飞机救援 · 超级徒步大佬 · 默认昵称房间与 24 生肖 · 介绍折叠（2026-12-29）

### 1. 需求
- 爬山提示框里不要出现「下山离开」；提示词出现几率 70%。
- 31 省的山为隐藏：登顶 1 座解锁 10 省并提示，2 座解锁 20 省，3 座解锁 30 省，西藏最后，登顶 5 座解锁西藏。
- 新增「超级徒步大佬」账号：可用 5 金币更换一次，权利等同 GM。
- 爬山时山峰介绍更短并默认隐藏可展开；下方操作介绍也隐藏可展开；二维码下面的山介绍不写；缆车介绍和开场旁白介绍隐藏可展开。
- 开局选择「轻装速登 / 稳妥登山 / 重装周全」，不要在主界面显示。
- 加入房间最多 500 人；离线 12 生肖增加到 24 只（每个生肖 2 只）；昵称默认「登山小白」；房间默认 `dust2`；拥有 2 金币可更改房间号名称。
- 「整装出发」按钮再大一倍；第一次登山登顶后选择简单 / 中等 / 困难，通过率不要写上。
- 提示的「往后退」回退 20% 不要作为选项，改成 10% 几率随机出现。
- 增加上山失败可选择飞机救援：设定 1 金币可直接到达山顶；6000 m 以上飞机救援免费一次；飞机救援下山有动画；救援后不消耗金币；登录 7000 m 以上一次消耗 1 金币。

### 2. 数据与状态（`js/data.js` / `js/state.js` / `js/zodiac.js`）
- `data.js`：`CONFIG.eventChance = 0.7`；`KITS` 三套开局装备（`light 轻装速登` 体力消耗 −12% / `balanced 稳妥登山` / `heavy 重装周全` 体力消耗 +10%、耗时 +8%，各带 `supplies / startStats / desc / tag / icon`）。
- `zodiac.js`：新增 `HIKER_ACCOUNT`（`id:'hiker'`、名称「超级徒步大佬」、`cost:5`、`gm:true`、`tag:'5 金币 · GM 同等权利'`、desc）与 `byId('hiker')`、`avatarSVG('hiker')` 支持；`ZODIACS` 仍为 12 生肖（hiker 作为独立账号卡片渲染在生肖末尾）。
- `state.js`：`createState` 增 `kitChosen:false`、`kitId/kitName`、`rescueUsed:false`、`freeRescueUsed:false`、`rescued:false`；`zodiacId === 'hiker'` 与 `gm` 同样置 `s.gm = true`、GM 名称「超级徒步大佬」；`normalizeState` 补齐旧存档缺省字段。

### 3. 引擎（`js/engine.js`）
- `chooseKit(state, kitId)`：校验 kit，写 `kitId/kitName/kitChosen`，非 GM 按 kit 重置 `supplies / stamina / water / morale`（叠加生肖加成），非法 id 返回 `{ok:false}`。
- `rescueFee(state)`：`altTop >= 7000 → 1`；`>= 6000 → 本局首次 0（freeRescueUsed 后 1）`；其余 1。`rescueInfo(state)`：GM 不可用、`rescueUsed` 后不可用，返回 `{available, fee, free}`。`planeRescue(state, feePaid)`：校验 →（未预扣时按 fee 扣币 / 免费时置 `freeRescueUsed`）→ 置 `rescueUsed/rescued`、状态恢复至 70、`progress = 100`、`settle(state,'summit')`；**`feePaid=true` 时不再二次扣费**（界面在飞行动画开始前已扣费，修复低海拔 1 金币救援二次扣费导致余额不足失败的缺陷）。
- `advance` 中弹窗率 `C.eventChance`（0.7）；「稳定攀登」提示保持移除。

### 4. 界面与控制器（`index.html` / `styles.css` / `js/render.js` / `js/main.js` / `js/net.js`）
- **提示框去「下山离开 / 往后退」**：`withCommonChoices` 改为直接返回 choices 副本；`openChoiceModal` 在非嘉年华提示时调用 `maybeRandomRetreat()`（`RETREAT_CHANCE = 0.10`，`RETREAT_PCT = 20`，非 GM 且非救援中；进度 −20、耗时 +3 分钟、日志与 toast「⬅ 随机后退 20%：62% → 42%」）。
- **开局装备**：`startGame` 后普通玩家调用 `showLoadoutModal()`（`modalMode='loadout'`、tag「🎒 开局装备」、三选项），选择后 `chooseLoadout` → `E.chooseKit` → 关闭并提示；GM / hiker 跳过。`paintKits / #kitGrid` 不再渲染到首页（首页无装备选择区）。
- **难度不写通过率**：`showDifficultyModal` 文案仅列难度名与消耗说明；`allowedDifficulties` 规则不变。
- **超级徒步大佬**：`activateHiker()` 检查 `HIKER_COST = 5` 金币 → `S.spendCoins(5)` → `selectedZodiac='hiker'` → 重绘生肖卡片（选中态 + `zodiacDetail` 显示「🥾 超级徒步大佬 · 5 金币 · GM 同等权利」）、`W.setZodiac('hiker')`、离线同伴以 hiker 开局；`isGmLike` 含 `gm | hiker`，开局跳过装备/难度、日志与 toast 用「🥾 超级徒步大佬」文案；`render.buildZodiacs` 在 GM 卡片后追加 `zodiac-card-hiker`（默认折叠在展开区之后可见）。
- **默认昵称 / 房间 / 改房名**：`#nameInput` 默认「登山小白」；`loadRoomName()` 返回小写（默认 `dust2`，修复显示为 `DUST2` 的问题），`#roomInput` 只读；`#roomChangeBtn` 展开 `#roomEditRow`，`confirmRoomChange` 校验 `ROOM_COST = 2` 金币 → 扣费 → 写入 `#roomInput / #lobbyRoom / localStorage['xs_room_name_v1']` → toast；`joinOnline` 统一小写。
- **24 只离线生肖 / 500 人**：`net.js` `startOfflineCompanions` 对每个生肖生成 2 只（共 24 只，名字 `登山小白1..24`，全部 0% 起跑）；`MAX_PLAYERS = 500`（服务器同步 500）；`render` 队伍面板显示「24 生肖同行」。
- **首页折叠与文案**：删除 `#homeSub`（二维码下方不再写山介绍）与 `#kitGrid`；山峰介绍改为可展开按钮「展开山峰介绍 · 缆车 · 开场旁白」（`md-more` details）；`#homeMore` 为 `<details>` 折叠「📖 玩法与操作介绍」，内含缆车 / 旁白 / 装备 / 难度 / 雪山营地 / 金币 / 救援 / 解锁 / GM 与超级徒步大佬 / 房间规则；`#startBtn` 字号 32px（`styles.css #startBtn`，约 91px 高）；`renderResult` 增加「🛩 飞机救援 · 已乘救援飞机直达山顶」行。
- **飞机救援 UI**：`handleResult` 在非登顶时读取 `E.rescueInfo`，弹窗 tag「🛩 登山失败 · 飞机救援」，选项「🛩 呼叫飞机救援（🪙 N 金币 / 本山免费 1 次）· 直接登顶」+ 免死（有币时）+ 结束本局；`callPlaneRescue` 校验并预扣金币（或免费）→ `W.playTravel('plane', progress, 2400)` 飞行动画 + toast → 2.52 s 后 `E.planeRescue(state, fee>0)` → `syncAll / updateCoinUI` → `handleResult(res.result)` → 登顶 360° 环绕后结算。
- **资源版本**：`index.html` 全部资源 `?v=20261229b`。

### 5. 验证
- **语法**：全部 JS `node --check` 通过。
- **单测（临时脚本）**：`xs_round21_test.js` **43/43**（eventChance 0.7、KITS 三套与 chooseKit 非法拒绝、hiker 账号与 GM 同权 / 免救援、默认昵称与房间字段、救援字段初始化、飞机救援低山 1 币 / 无币失败 / 二次拒绝 / **feePaid 不二次扣费**、6000–6999 首次免费且用完后 1 币、7000+ 每次 1 币、500 人、dust2 / 登山小白、24 只离线同伴且每生肖 2 只、31 省解锁与西藏最后、生肖解锁、金币回归）；回归 `xs_round20_test.js` 46/46、`xs_gm_coin_test.js` 39/39、`xs_difficulty_test.js` 22/22、`xs_round19_test.js` 41/41（阈值更新为 0.64–0.76）。
- **无头 Edge `cdp-wow-v8-r21.js`（1360×900 + 390×844）** **36/36**，`CONSOLE_ERRORS []`：首页 `?v=20261229b`、无 `#homeSub / #kitGrid`、`#homeMore` 折叠可展开（含缆车 / 旁白文案）、`#startBtn` 32px / 91px 高、默认「登山小白 / dust2 只读」；生肖 6 张 + 折叠按钮 + GM + hiker，折叠展开 12 张；hiker 0 币拒绝、5 币成功扣费并选中、可切回虎；改房名 0 币拒绝、2 币成功写入 `summit88` 并持久化；31 省 0 座锁定（`grid-locked` + 下拉 1 项占位）、1 座标签「已解锁 10/31」+ 10 省选项、2/3/5 座 20/30/31 省且西藏最后、5 座后选西藏显示 10 座雪山含珠峰；开局 24 只离线生肖「24 生肖同行」、装备弹窗 3 选项无「通过率」、选择后 `kitChosen`；难度弹窗 3 选项无「通过率」；提示框（分岔）无「下山离开 / 往后退」且 10% 随机后退生效（62% → 42%）；香山失败弹窗含「呼叫飞机救援（🪙 1 金币）」、点击后 `isRescueActive()` 真 / 金币 1→0 / toast 起飞、2.5 s 后进结算页含「🛩 飞机救援」且金币 0→1（仅登顶 +1，无二次扣费）；6000 m 山（四姑娘山 6250 m）进山费扣 6 币、失败弹窗「本山免费 1 次」、救援不扣币、结算金币 4→5；手机端 390×844 首页与装备弹窗在视口内。
- **截图目检**：`r21_home_desktop / r21_home_expanded / r21_home_hiker / r21_home_room / r21_home_province / r21_loadout / r21_difficulty / r21_prompt_retreat / r21_rescue_modal / r21_rescue_flying / r21_result_rescued / r21_rescue_free / r21_result_free / r21_mobile_home / r21_mobile_loadout` 排版正常。
- **修复的缺陷**：① `loadRoomName()` 返回 `DUST2` 大写导致首页默认房间号显示不符「dust2」；② `E.planeRescue` 与 `callPlaneRescue` 双重扣费，低海拔 1 金币救援在扣费后余额为 0 被 engine 拒绝、玩家卡在飞行后无结算——engine 新增 `feePaid` 参数跳过二次扣费，并补单测断言。

### 6. 保存（2026-12-29）
- 本地 `xiangshan-climb-wow/` 为完整开发版；已整目录同步到 GitHub 绑定目录 `xiangshan-climb-3d/`（`diff -rq` 确认一致，排除 `.git` / `.workbuddy`）。
- **GitHub**：功能提交 `b397a96`（`feat: 提示框去下山离开与随机后退10%、开局装备三选一、难度不写通过率、飞机救援（6000m+首免/7000m+1币）、超级徒步大佬账号、默认登山小白与dust2、2币改房名、离线24生肖、500人房间、首页介绍折叠`，13 个文件）已推送 `origin/main`（`git ls-remote origin HEAD` 核对为 `b397a96`；推送过程中代理多次 502，重试第 5 次成功）。
- **线上**：用户确认后已用 `workbuddy_sites_deploy` 重新部署 `xiangshan-climb-3d/` 成功（`verified:true`，`sandboxId: itsu7r6mxynowvtuvasjwf7q5zypzst3a3iytxx7`）；分享链接不变：`https://beijing-mountain-climb-3d.app.workbuddy.host/?sharecode=OH7GEQEE2S`。curl 核对线上 `index.html` 含 19 处 `?v=20261229b`，带 `sharecode` 拉取线上 `js/main.js`（111484 字节）确认含 `callPlaneRescue / activateHiker / RETREAT_CHANCE / 超级徒步大佬`，线上已更新为第二十一轮版本。

## 二十二、31 省由北向南解锁 · 机灵鼠起 · 23 随机生肖队友 · 简单 80% 限 3 次 · 金币积分榜 · 隐藏山 20 金币待定 · 16 点夜间模式 · 遇虎 5% 无条件下山 · 担架下山动画 · 动物/瀑布/吊桥/山洞 · 13 首配乐 · 原版/仿苹果双界面（2026-12-29）

### 1. 需求
- 31 省名山初始全部上锁：登顶 1 座解锁 10 省、2 座 20 省、3 座 30 省、5 座解锁西藏最后 1 省；解锁顺序按中国「由北向南、由东向西」。
- 上来只有一个生肖「机灵鼠」，每登顶一座山解锁一个生肖；离线 23 位组队生肖的昵称随机。
- 简单难度通关率 80%，跨局最多可选 3 次简单模式。
- 记录排行榜积分（金币积分）；金币可开启隐藏山，暂定 20 金币一座，隐藏山名称为「待定」。
- 每天 16:00 以后开启夜间模式（环境变黑变暗）；暴雨要打雷；暴雪要下雪。
- 下山时要有动画：两位救援队员用担架把玩家抬下山后再进入结算画面。
- 山上有可爱的野猪、兔子、羚羊、鹿、老虎、熊猫、猴子，天空有鸟；有的山有瀑布、吊桥和山洞。
- 遇见老虎无条件下山，老虎出现概率 5%；随机在山上加入吊桥和山洞。
- 新手第一次玩尽量简单。
- 右上角设计两个 UI：原版 / 仿苹果界面，可随时选择（存档记住）。
- 背景音乐加入钢琴曲：卡农、菊次郎的夏天、月光奏鸣曲、夜曲、搁浅、蒲公英的约定、晴天、七里香、爱在西元前，以及「夜间巡航」。
- 保存本地 + 同步 GitHub + 更新线上分享链接。

### 2. 数据与状态（`js/mountains_cn.js` / `js/state.js` / `js/zodiac.js`）
- `mountains_cn.js`：新增 `HIDDEN` 隐藏山 6 座（`buildProvinceMountain('隐藏山','hd',hi,'待定', 520+hi*160, 31+hi)`），`name = '待定'`、`group = 'hidden'`、`province = '隐藏'`、`icon = '🗝'`、`badge = '隐藏山 · 待定'`、`tag = '隐藏山 · 20 金币开启'`、`summary/safety/introVoice/summitVoice/quote` 均以待定文案，`levelMul 0.96 / diffMul {easy:0.72, hell:1.2}`；`M.HIDDEN = HIDDEN` 并 `push` 进 `M.LIST`（总 329 座）；分组元信息新增 `hidden: { label: '🗝 隐藏山 · 待定（20 金币）', list: HIDDEN }`。
- `state.js`：
  - `PROVINCE_ORDER` 31 省顺序：黑龙江、吉林、内蒙古、辽宁、新疆、北京、天津、河北、山西、宁夏、青海、山东、甘肃、陕西、河南、江苏、安徽、上海、湖北、四川、浙江、重庆、江西、湖南、贵州、福建、云南、广西、广东、海南、**西藏**（`unlockedProvinceCount`：0→0，≥5→31，否则 `min(30, n*10)`）。
  - 简单模式：`SIMPLE_KEY='xs_simple_used_v1'`、`SIMPLE_MAX=3`、`loadSimpleUsed()`、`addSimpleUse()`、`simpleLeft()`。
  - 隐藏山：`HIDDEN_KEY='xs_hidden_unlocked_v1'`、`HIDDEN_COST=20`、`loadHiddenUnlocked()`、`unlockHidden(id)` → `{ok, already?, list|msg}`（不足 20 币返回「🪙 金币不足：开启隐藏山需要 20 枚金币（现有 N 枚）」；已开启幂等返回 `already:true`）。
  - 排行榜：`BOARD_KEY='xs_leaderboard_v1'`、`loadLeaderboard()`、`recordLeaderboard(entry)`（字段 `name/points/coins/mountain/minutes/zodiac/at/ts`，按积分降序 → 用时升序 → 时间降序，保留前 20）。
  - `createState` 新增 `easyUsed:false`（本局是否已计一次简单模式），`restLimitOf(state)` 对 `easyFirst` 额外 +2 次原地休整；`normalizeState` 补齐 `easyUsed`。
- `zodiac.js`：默认选中 `rat`，`ZODIACS` 12 生肖完整列表不变（`selectedZodiac` 默认值为 `'rat'`）。
- 存档键总览：`bj_climb_coins_v1`、`bj_climb_total_summits_v1`、`xs_zodiac_unlocked_v1`、`xs_room_name_v1`、`xs_tutorial_v1`、`xs_music_track_v1`、`xs_simple_used_v1`、`xs_hidden_unlocked_v1`、`xs_leaderboard_v1`、`xs_ui_v1`。

### 3. 引擎与 3D 世界（`js/engine.js` / `js/music.js` / `js/world.js`）
- `engine.js`：`chooseKit` 对 `state.easyFirst` 在非 GM 重置补给后额外给 `water/snack/tea/bandage` 各 +1（与 `startGame` 的首局奖励叠加不丢失）；`canDisaster` 增加 `!state.easyFirst`（新手首局无灾害）；新增 `tigerDescend(state)`（置 `tigerDown = true`、`settle(state, 'tiger')`，结局文案「遇见老虎，无条件紧急下山」与详情「山林里突然窜出一只老虎，按登山安全规则必须无条件立即下山——两位救援队员用担架把你抬回了山脚。」）。
- `music.js`：新增 `PIANO_TRACKS`（`canon / summer / moonlight / nocturne / kuozhan / dandelion / sunny / qilixiang / lovebefore / nightcruise`）+ 原三首（`penta / aotai / fresh`）共 13 首；`TRACK_NAMES` 中文名、`TRACK_ORDER`；程序化钢琴音色 + 4 小节和弦分解 + 四场景（calm/climb/summit/danger）主题旋律，播完自动循环；`nightcruise` 额外带合成器铺底与脉冲低音；`XS_MUSIC` 导出 `TRACK_ORDER / PIANO_TRACKS`。试听与播放都支持新曲。
- `world.js`：
  - 动物：`buildWildlife` 沿山道放置 7 种可爱动物 `rabbit / deer / boar / monkey / panda / antelope / tiger`（`counts().animals` 暴露种类、`wildlife` 为数量），带待机 / 跳动小动画；天空飞鸟 `birdGroup` 12 只；`counts()` 暴露 `birds / birdVisible / wildlife / animals`。
  - 瀑布：`buildWaterfall` 纹理流动 + 水雾粒子（`counts().waterfall`）；部分山有瀑布（`mountainHasWaterfall` 类哈希判定）。
  - 吊桥 / 山洞：`mountainHasBridge`（哈希 <45）、`mountainHasCave`（哈希 <50）生成 `trailBridgeGroup / trailCaveGroup`，`counts().bridge / cave` 暴露。
  - 夜间：`isNightNow()`（本机时间 ≥16:00 视为夜间，支持 `setNightMode(v)` 覆盖供测试），`applyTime` 夜间分支压暗天空 / 雾 / 灯光，切 `document.body.classList.toggle('night-mode', night)` 并直接同步 `#nightPill.hidden`；`XS_WORLD` 导出 `isNightMode / setNightMode / setTime`。
  - 暴雨 / 雷电：`applyDisaster('downpour' | 'lightning')` 激活降雨水滴与 `lightningActive`；落雷改为**按累计时间 `clock.elapsedTime` 驱动**（`lightningNextAt` 间隔 1.3–3.7 s 暴雨 / 1.4–4.0 s 雷电，`lightningUntil = elapsed + 1.15` 控制闪电折线可见窗口），落雷时 `flashLight.intensity = 5.2`、`shake ≥ 0.55`、`lightningStrikes += 1`、播放 `thunder` 音效；`counts()` 新增 `lightningActive / lightningStrip / lightningStrikes`。暴雪 `snowVisible` 下雪粒子已有。
  - 性能 / 清理：`buildWildlife / buildWaterfall / buildTrailFeatures` 在山切换时移除旧对象（`wildlifeList / waterfallGroup / trailBridgeGroup / trailCaveGroup` 重置）。

### 4. 界面与控制器（`index.html` / `styles.css` / `js/render.js` / `js/net.js` / `js/main.js`）
- **版本与结构**：`index.html` 全部 19 处资源升为 `?v=20261230a`；右上角新增 `.ui-switch`（「原版 | 仿苹果」两按钮 `#uiSwitch .ui-switch-btn[data-ui]`）、`#nightPill` 夜间胶囊；声音面板 `#musicTrackBtns` 扩为 13 首；新增 `#stretcherOverlay`（SVG 两位救援队员抬担架下山动画遮罩：`stretcher-stage / svg / text`，`@keyframes stretcherDescend / stretcherSway / rescuerStep`）。
- **界面皮肤（原版 / 仿苹果）**：`loadUiSkin() / setUiSkin(skin, silent) / getUiSkin()`，写 `document.body.dataset.ui`、存 `xs_ui_v1`、切按钮 `selected / aria-pressed`，`bind()` 启动时恢复并绑定 click；`styles.css` 新增 `body[data-ui="apple"]` 仿苹果皮肤（SF 字体栈、`--maple:#0a84ff`、`--radius:22px`、毛玻璃 `backdrop-filter`、蓝色主按钮、卡片 / 生肖 / 选项 / 难度按钮统一圆角风格）与移动端适配。
- **夜间模式**：`syncNightUI()` 读 `W.isNightMode()` 切 `body.night-mode` 与 `#nightPill.hidden`，`bind()` 中立即调用并每 20 s `setInterval` 轮询（`nightWatchTimer`），`W.init` 后再次同步；`body.night-mode` 样式压暗 `#world`（`filter: brightness(.78) saturate(.9)`）与顶栏 / 胶囊 / 按钮 / toast。
- **难度与简单 3 次上限**：`showDifficultyModal` 简单项加「（通关率约 80% · 跨局剩余 N/3 次）」，用尽时加「· 已用完」+ `disabled`；`chooseDifficulty` 在 `easy` 且 `simpleLeft()<=0` 时拒绝并提示、用尽弹窗；选 `easy` 且本局 `!state.easyUsed` → 置 `easyUsed=true` 并 `addSimpleUse()`，日志与 toast 追加「（简单模式剩余 N/3 次）」；`renderModal` 的 `choice-btn` 支持 `disabled` 类与 `aria-disabled`（仍可点击以弹提示）。
- **新手首局超简单**：`startGame` 建 state 后若 `easyFirst`（非 GM 且总登顶 0）：四种补给各 +1、可用 `easy` 时默认 `difficulty='easy'`、`easyUsed=false`；日志与 toast「🌱 新手首局超简单：本局无灾害、不遇老虎，四种随身补给各 +1，原地休整额外 +2 次，默认按简单难度计费。」`resumeGame` 补齐 `easyUsed / easyFirst / tigerDown` 默认值。
- **遇虎 5% 无条件下山**：`doAdvance` 在推进结算后、若 `!state.ended && res.kind !== 'result' && paceId !== 'rest' && !state.gm && !state.easyFirst && !state.tigerDown && Math.random() < TIGER_CHANCE(0.05)` 且 `E.tigerDescend` 存在 → 调 `E.tigerDescend(state)`、清灾害、toast「🐅 山林里突然窜出一只老虎！无条件下山…」、`handleResult(tigerRes.result)`；`handleResult` 对 `outcome === 'tiger'` 直接进结算（不提供飞机 / 免死救援）。
- **担架下山动画 → 结算**：`playStretcher(text, done)` 显示 `#stretcherOverlay`（两位救援队员抬担架下行）、`W.playLocomotion('walk')`、`W.setMood('scared')`、`A.play('step')`，`STRETCHER_MS = 2600` 后隐藏并回调；`finish(result)` 在非登顶且非虎的 `outcome`（`descend` / `fail` 等）先播担架再 `finalize()`，虎结局用专属文案「🐅 山林遇虎 · 无条件下山：两位救援队员用担架把你抬下山…」，主动下山「⛰ 主动下山离开：两位救援队员用担架把你抬下山，随后进入结算…」；`showHome / startGame` 开头 `hideStretcher()`；`descendMountain` 改为 `E.settle(state,'descend',...)` → `finish(res)`（不再直接回首页）；`isFinishing` 改为 `!!finishTimer || stretcherActive`。
- **金币 = 排行榜积分**：`finish` 设 `result.coinPoints = result.coinsTotal`，登顶时 `S.recordLeaderboard({name, points: coinsTotal, coins: coinsTotal, mountain, minutes, zodiac})` 存入 `result.leaderboard`（未登顶则读取现有榜单）；`updateCoinUI` 文案重写：金币即排行榜积分、每通关 +1、可开启隐藏山（20 枚）/ 免死 / 缆车或飞机救援（1 枚）/ 改房号（2 枚）/ 更换超级徒步大佬（5 枚）。
- **隐藏山**：`pickMountainGroup('hidden')` 若已有开启的隐藏山直接选中第一座，否则仅重绘卡片；`selectMountain(id, keepGroup)` 对 `group === 'hidden'` 且未开启的调用 `S.unlockHidden`，失败 toast 并返回，成功 `updateCoinUI()` + toast「🗝 已消耗 20 枚金币开启隐藏山「待定（待定）」，剩余 N 枚」；`render` 山卡 `.mountain-card.hidden-locked`、网格提示 `.grid-locked.hidden-hint` 显示已开启数量。
- **23 位随机生肖队友**：`net.js` 离线生成 23 位队友（随机昵称取自 `N.AI_NAMES` 去重、随机生肖可重复），共 24 人；`render.renderTeam` `#teamCount` 文案「23 位生肖队友同行（随机名）」+ 倒地数；`goOffline / updateNetLabels / selectMountain` 等的在线退出与开局 toast 统一「23 位随机队友 / 23 位随机昵称 / 24 人同行」。
- **配乐**：`MUSIC_TRACKS` 13 首、`randomizeMusic()` 从 `MU.TRACK_ORDER` 随机；`bindSoundPanel` 对钢琴曲 toast「（钢琴曲 · N BPM · 夜间巡逻合成器铺底）」等；声音面板 `.sound-panel` 限高滚动、`.sp-modes--many` 两列排布 13 首。
- **文案**：`TUTORIAL_STEPS`、`showHelp`（「✨ 第 22 轮新玩法」11 条 + 配乐 13 首 / 生肖 / 隐藏山 / 简单 3 次 / 担架 / 动物瀑布吊桥山洞 / 5% 遇虎 / 16:00 夜间 / 23 队友 / 双界面）、`home-note`、`index.html` 说明全部同步重写；`README.md` 整篇重写为第二十二轮版。
- `XS_MAIN` 新增导出：`setUiSkin / getUiSkin / loadUiSkin / playStretcher / hideStretcher / syncNightUI / finish / handleResult / pickMountainGroup / isStretcherActive / getTigerChance / getStretcherMs / getSelectedZodiac / getMusicTracks`；`XS_WORLD.counts()` 新增 `lightningActive / lightningStrip / lightningStrikes`。

### 5. 验证
- **语法**：全部 JS `node --check` 通过。
- **单测（临时脚本）**：新增 `xs_round22_test.js` **57/57**（31 省顺序与西藏最后、0/1/2/3/5 座 → 0/10/20/30/31 省、默认机灵鼠、简单 80% 与 `hd1=0.662`、简单 3 次上限、6 座隐藏山「待定 / 20 币 / 幂等」、排行榜排序与保留 20、`easyFirst` 无灾害 + 休整 +2 + GM 非首局、普通局可触发灾害、`normalizeState` 字段、`tigerDescend` 结局 / 担架 / 清灾害、`descend` 结算、23 队友随机名 / 12 生肖可选、23 组队计划、静态检查 `index.html` 19 处 `?v=20261230a`、13 曲目按钮、钢琴曲、CSS 与 main 关键符号）；回归 `xs_difficulty_test.js` 22/22、`xs_round19_test.js` 41/41、`xs_round20_test.js` 46/46、`xs_round21_test.js` 43/43（chooseKit 用例补 `ks.easyFirst=false` 以对齐首局 +1 补给）、`xs_gm_coin_test.js` 39/39。
- **无头 Edge `cdp-wow-v8-r22.js`（1360×900 + 390×844）** **46/46**，`CONSOLE_ERRORS []`：版本 `?v=20261230a`、4 个分组含「🗝 隐藏山 · 待定 🪙20」、仅机灵鼠可选其余 5 张锁定、金币文案含「金币即排行榜积分 & 隐藏山 20」、24 人 / 23 位生肖队友同行（随机名）且队伍 24 行、首页折叠介绍覆盖新玩法、右上角原版 / 仿苹果切换与持久化、仿苹果皮肤、6 张隐藏山卡片 0/6 与 20 币开启、隐藏山开启后进入 520 m 山、简单 3 次用尽置灰「已用完」、简单 80% 提示、13 首配乐按钮与钢琴曲播放、雨 / 雷 / 雪 / 落雷计数增长（`lightningStrikes` 增量 ≥1）、7 种动物 + 12 只飞鸟 + 瀑布 + 吊桥 + 山洞、遇虎 5% 触发担架动画与 tiger 结算、主动下山担架 → descend 结算、登顶金币积分榜与解锁稳力牛、10 省、夜间模式（`body.night-mode` + `#nightPill`）、手机端 390×844 首页 / 仿苹果 / 装备弹窗 / 游戏中排版正常。
- **截图目检**：`r22_home_classic / r22_home_apple / r22_night_home / r22_home_hidden_locked / r22_home_hidden_unlocked / r22_difficulty_limit / r22_game_desktop / r22_stretcher_tiger / r22_result_tiger / r22_result_summit / r22_result_descend / r22_mobile_home / r22_mobile_home_apple / r22_mobile_loadout / r22_mobile_game_apple` 均正常；仿苹果蓝色毛玻璃与原版米色纸质风格区分明显；担架遮罩显示两位救援队员抬担架下行与文案；结算页含金币积分 / 解锁生肖 / 解锁 10 省列表。
- **修复的缺陷**：① `E.chooseKit` 重置补给覆盖了首局 +1 奖励 → 在 `chooseKit` 内重新追加；② `W.setNightMode` 后首页 `#nightPill` 未显示 → `applyTime` 直接同步 `#nightPill.hidden` 并新增 `syncNightUI` + 20 s 轮询；③ 无头环境下 rAF 被节流，原按 `dt` 递减的 `lightningTimer`（dt 上限 0.05）6 秒内累积不足导致落雷不触发 → 改为按 `clock.elapsedTime` 驱动的 `lightningNextAt / lightningUntil`，并新增 `counts().lightningStrikes` 持久计数便于断言。

### 6. 保存（2026-12-29）
- 本地 `xiangshan-climb-wow/` 为完整开发版；已整目录同步到 GitHub 绑定目录 `xiangshan-climb-3d/`（`diff -rq` 确认一致，排除 `.git` / `.workbuddy`）。
- **GitHub**：功能提交 `47b86f1`（`feat: 31省由北向南解锁、机灵鼠起、23随机队友、简单80%限3次、金币积分榜、隐藏山20金币待定、16点夜间模式、遇虎5%无条件下山、担架下山动画、动物瀑布吊桥山洞、13首配乐、原版仿苹果双界面`，14 个文件，+1473 / −246）已推送 `origin/main`（`7a032d8..47b86f1  main -> main`，`git ls-remote origin HEAD` 核对为 `47b86f1`）。
- **线上**：等待用户确认时用户直接提出第二十三轮需求，未重新部署；线上仍为第二十一轮版本（`?v=20261229b`），将在第二十三轮完成后一并部署。分享链接不变：`https://beijing-mountain-climb-3d.app.workbuddy.host/?sharecode=OH7GEQEE2S`。

## 二十三、结算名次/失败小窗 + 其他折叠 · 朗读右上角 · 徒步大佬 · 高峰每档首次免金币 · 爬山距离 50%（2026-12-29）

### 1. 需求
- 结算画面后显示的名次和登山失败都要改成小窗口，其他内容折叠。
- 「超级徒步大佬」改名为「徒步大佬」。
- 5000 / 6000 / 7000 / 8000 m 以上的高峰，普通玩家可以免金币尝试登山一次。
- 登山提示出来的「知道了」删除；「朗读这段」放在右上角。
- 所有爬山距离缩短为原来的 50%。

### 2. 数据与状态（`js/data.js` / `js/state.js` / `js/zodiac.js`）
- `data.js`：`CONFIG.lengthMul` 2 → **1**（所有山的路线距离为原来 50%）；`closeMinute = startHour*60 + round(450*lenMul)` 现为 **930（15:30 清场）**，8849 m 峰同样 930；`coinFeeFor` 不变（5000+ 5 / 6000+ 6 / 7000+ 7 / 8000+ 8 金币）。
- `state.js`：新增高峰首次免费档位：`FREE_PEAK_KEY='xs_free_peak_v1'`、`PEAK_TIERS=[5000,6000,7000,8000]`、`peakTierOf(alt)`（<5000 → 0，否则返回满足的最高档）、`loadFreePeakUsed()`、`freePeakLeft(alt)`（该档未用 → true）、`useFreePeak(alt)`（写入 localStorage 并返回档位，已用幂等）；`XS_STATE` 导出以上全部接口。
- `zodiac.js`：`hiker` 账号 `name` 与 `desc` 由「超级徒步大佬」改为「徒步大佬」（id `hiker` / emoji 🥾 / cost 5 / gm:true 不变）；`state.js` 中 hiker 的 `playerName` 同步为「徒步大佬」。

### 3. 引擎与控制器（`js/engine.js` / `js/main.js`）
- `engine.js`：`advance` 的进度与体力 / 水分消耗仍按 `lengthMul` 缩放——`lengthMul = 1` 时单步稳步 +9%、慢行 +6%、快走 +14%，单步体力 / 水分消耗同比例增大，全程总预算与三档通过率校准目标不变；天气切换 `weatherShiftEvery * lengthMul`、灾害冷却 `disasterCooldown * lengthMul` 的等效节奏保持一致；相关「×2」注释改为按长度系数描述。
- `main.js` `startGame`：非 GM 计算进山费前先判断 `S.freePeakLeft(m.altTop)`，命中则 `freePeakTier = S.peakTierOf(m.altTop)`、`fee = 0` 不扣金币；建 state 后写日志「🎫 海拔 N m+ 高峰首次免费尝试：本次免收进山费（每档高峰 1 次，本档已使用）。」、toast「🎫 海拔 N m+ 高峰首次免金币尝试：本次免收进山费」并调用 `S.useFreePeak(m.altTop)` 记录档位；未命中且金币不足仍提示「🪙 进山费不足」并退回首页。GM / 徒步大佬照旧免收。
- `main.js` 文案：帮助「✨ 第 23 轮新玩法」新增 5 条（结算小窗折叠 / 提示去知道了+朗读右上角 / 徒步大佬改名 / 高峰每档首次免费 / 距离 50%）；高海拔进山费条目补「普通玩家每档高峰各有 1 次免金币尝试」；目标条目改为「路线距离已缩短为原来的 50%（时限同步缩短）」；`updateCoinUI`、帮助、激活提示、账卡片等「超级徒步大佬」全部改为「徒步大佬」。
- 其余源码（`render.js` / `zodiac.js` / `state.js` / `index.html` / `styles.css` / `README.md`）同步改名。

### 4. 界面（`index.html` / `styles.css` / `js/render.js`）
- **结算页：两个小窗口 + 其余折叠**
  - 新增 `.result-mini-row`：「🏅 名次」小窗 `#resultRankMini`（值 `#resultRankMedal`、副文案 `#resultRankMiniSub`）——登顶显示「🥇/🥈/🥉/🎖 第 N 名」+「共 M 人 · 积分第 N 名」，未登顶显示「未登顶」+「本局进度 P% · 共 M 人」；「⛔ 登山失败」小窗 `#resultFailMini`（`#resultFailMiniTitle` / `#resultFailMiniSub`）——仅未登顶显示，标题为 `result.title`，副文案为 `failReason`（与标题相同或为空时显示「未能登顶 · 完成进度 P%」）。原大号 `#resultRankMedal` 移入名次小窗。
  - 其余内容收进 4 个默认收起的 `<details class="result-fold">`：`#resultFoldDetail`（📊 详细成绩与数据 → `#resultGrid`）、`#resultFoldBoard`（🏆 名次与排行榜 → `#resultRankList`）、`#resultFoldHistory`（📒 本山历史成绩 → `#resultHistory`）、`#resultFoldQuote`（💬 结算结语 → `#resultQuote`）；`renderResult` 每次把 4 个 `open` 置 false；summary 右侧显示「展开 ▾ / 收起 ▴」。
  - CSS：`.result-mini-row / .result-mini / .rm-label / .rm-value / .rm-sub / .result-mini-fail`、`.result-fold / summary / summary::after / [open]`；仿苹果皮肤对应圆角灰底与红色失败小窗；720 px 以下两小窗并排自适应、折叠标题缩小。
- **弹窗：「知道了」删除 + 「朗读这段」右上角**
  - `renderModal`：`showClose = !!cfg.footLabel || !hasChoices`，带选项的登山提示（事件 / 灾害 / 分岔 / 高海拔 / 嘉年华 / 难度 / 装备 / 救援）`#modalCloseBtn.hidden = true`；无选项的说明弹窗（玩法说明）仍显示「知道了」。`foot.hidden = !showClose && !cfg.readText`。
  - `#modalReadBtn` 加 `.modal-read-btn` 类；`.modal { position: relative }`，`.modal-read-btn { position:absolute; top:12px; right:14px; width:auto }`（手机 `top:9px; right:10px`）；带朗读按钮时 `#modalBox.has-read`、`.modal.has-read { padding-top:48px }`（手机 44px）避免遮挡标签 / 标题。
- **山卡与详情**：`render.buildMountains` 该档有免费次数时 `.mc-fee` 显示「🎫 首次免费 · 原 🪙 N」；`paintMountainDetail` 进山费标签追加「🎫 本档高峰首次可免金币尝试 1 次」。
- 版本：`index.html` 19 处资源升为 `?v=20261230b`；首页 `#homeMore` 进山费条目补免费说明，并新增「📏 所有爬山距离缩短为原来的 50%…结算页只显示名次与登山失败两个小窗口…朗读这段在右上角，登山提示不再显示知道了」；`README.md` 新增「第二十三轮新增玩法」，更新摘要 / 金币用途 / 提示框规则 / 难度校准 / 项目结构。

### 5. 验证
- **语法**：全部 JS `node --check` 通过。
- **单测（临时脚本）**：新增 `xs_round23_test.js` **46/46**（`lengthMul=1`、`closeMinute=930`、稳步 9% / 慢行 6%；hiker 改名与 state 名称、app 代码无旧名；`peakTierOf` 边界 4999/5000/5999/6000/6999/7000/7999/8000/8849、四档独立、幂等、持久化 `xs_free_peak_v1`、不扣金币、main 接入与山卡 / 详情文案；结算 2 小窗与 4 折叠、默认收起、render 逻辑与 CSS；弹窗关闭按钮隐藏条件、朗读按钮类 / 绝对定位 / `has-read`；19 处 `?v=20261230b`、帮助 / 首页 / README 文案）；回归 `xs_round22_test.js` 57/57、`xs_round21_test.js` 43/43、`xs_round20_test.js` 46/46、`xs_round19_test.js` 41/41、`xs_difficulty_test.js` 22/22、`xs_gm_coin_test.js` 39/39。
  - 回归适配：round19 旧「lengthMul 2 / 23:00 / 4.5%」断言改为「lengthMul 1 / 15:30 / 9%」；round21 hiker 名称改「徒步大佬」；round20 在 6000 m 向导断言前重置 `altPrompted.guide`（距离减半后上一「慢行」步已跨过 6000 m 提前弹出向导）；round22 版本号断言改 `20261230b`。
- **无头 Edge `cdp-wow-v8-r23.js`（1360×900 + 390×844）** **25/25**，`CONSOLE_ERRORS []`：版本 `?v=20261230b`、页面显示「徒步大佬」且无旧名、首页说明含免费尝试 / 50% / 两小窗；提示弹窗带选项时「知道了」隐藏、朗读按钮位于弹窗右上角（top gap 0–60、right gap 0–50、`has-read`）、无选项弹窗仍有「知道了」；0 金币选 5000–5999 m 山首次成功出发（`xs_free_peak_v1=[5000]`、金币仍 0、日志「首次免费尝试」）、同档第二次被「进山费不足」拦截且仍在首页、6000 m+ 档再次免费成功（`xs_free_peak_v1=[5000,6000]`）；游戏中单步稳步推进 ≈9%；登顶结算名次小窗「第 N 名 / 共 24 人」、失败小窗隐藏、4 个折叠全收起、点击「详细成绩」展开而其他仍收起；主动下山失败小窗显示「主动下山离开」+「未能登顶 · 完成进度 28%」、名次小窗「未登顶」、折叠收起；手机端结算两小窗不溢出、手机提示朗读按钮在右上角且「知道了」隐藏。
- **截图目检**：`r23_home / r23_prompt_modal / r23_free_peak_game / r23_result_summit / r23_result_summit_open / r23_result_descend / r23_mobile_result / r23_mobile_home / r23_mobile_prompt`；结算小窗与折叠排版清晰，手机端弹窗朗读按钮位于右上角。
- **修复的缺陷**：① `.narrate-btn { width:100% }` 把弹窗「朗读这段」在手机端拉成整行 → `.modal-read-btn` 增加 `width:auto`；② 下山结算的「登山失败」小窗标题与副文案重复（均为「主动下山离开」）→ 副文案改为「未能登顶 · 完成进度 P%」；③ 免金币 toast 随即被开局「出发！」toast 覆盖 → 免费提示写入开局日志，E2E 改为断言日志。

### 6. 保存（2026-12-29）
- 本地 `xiangshan-climb-wow/` 为完整开发版；已整目录同步到 GitHub 绑定目录 `xiangshan-climb-3d/`（`diff -rq` 确认一致，排除 `.git` / `.workbuddy`）。
- **GitHub**：功能提交 `2eea572`（`feat: 结算名次与登山失败小窗+其余折叠、朗读按钮移右上角去知道了、徒步大佬改名、高峰每档首次免金币、爬山距离缩短为50%`，9 个文件，+262 / −76）已推送 `origin/main`（`1945a0f..2eea572  main -> main`，`git ls-remote origin HEAD` 核对为 `2eea572`）。
- **线上**：等待用户确认后重新部署 `xiangshan-climb-3d/`（`workbuddy_sites_deploy`），分享链接不变：`https://beijing-mountain-climb-3d.app.workbuddy.host/?sharecode=OH7GEQEE2S`（线上此前为第二十一轮 `?v=20261229b`，本次部署将一并包含第二十二、二十三轮改动）。

---

## 二十三、第二十四轮：结算再缩小 50% + 右上角三套界面（2026-12-29）

### 1. 需求
- 登顶结算和下山失败结算「再做的小 50%」。
- 右上角设三个 UI：原版、仿苹果界面版本、科技大数据风格版本，并且可以选择。
- 同步到线上分享链接 `https://beijing-mountain-climb-3d.app.workbuddy.host/?sharecode=OH7GEQEE2S`，并保存到本地和 GitHub。

### 2. 界面切换控制器（`js/main.js` / `index.html`）
- `#uiSwitch` 新增第三个按钮 `<button class="ui-switch-btn" data-ui="tech" title="科技大数据风格界面">科技大数据</button>`，与「原版 | 仿苹果」并列在 `.topbar-right`。
- `loadUiSkin()` 合法值由 `apple | classic` 扩为 `apple | tech | classic`；`setUiSkin()` 同步映射三套皮肤、按钮 `.selected` 与 `aria-pressed` 状态、写入 `xs_ui_v1`，toast 文案用 `UI_SKIN_NAMES` 区分「原版 / 仿苹果毛玻璃 / 科技大数据风格」。
- `bind()` 中按钮事件遍历 `#uiSwitch .ui-switch-btn` 自动覆盖三套；技能说明、帮助「✨ 第 24 轮新玩法」、首页 `#homeMore` 与 `README.md` 同步更新为三套界面。

### 3. 结算再缩小 50%（`styles.css`）
- 登顶与下山失败共用同一 `#resultScreen .result-card`，以 `#resultScreen` 高优先级覆盖第二十三轮尺寸，整体约为上一版的 50%：
  - 卡片宽度 `1080px → 540px`、两栏间距 `16px → 8px`；领奖台区 `.result-stage` `min-height 430px → 215px`（手机 210 → 110px）。
  - `.result-main` 内边距 `clamp(14,2.2vw,22) → clamp(7,1.1vw,11)`，等级圆环 `68×68 / 38px → 34×34 / 19px`，标题 `clamp(22,3vw,28) → clamp(13,1.6vw,16)`，描述 `12px → 9px`。
  - 名次 / 登山失败小窗 `min-width 138 → 84px`、`max-width 230 → 140px`、内边距与字号同比例缩小（标签 8px、数值 11px、副文案 8px）；4 个折叠区 summary 10px、单元格 8/10px、按钮 11px、领奖台标牌 9px。
  - 手机端 `max-width:720px` 卡片进一步限制 `min(360px, 100%)`；顶部栏改为两行（品牌首行、右侧控件次行），避免三套界面按钮把品牌挤成竖排，屏幕 inset 同步调为 70px。

### 4. 科技大数据风格（`body[data-ui="tech"]`）
- 主题变量：`--ink #dff6ff`、`--ink-soft #86b6d4`、`--paper rgba(7,22,42,.9)`、`--line rgba(0,229,255,.3)`、`--maple #00e5ff`、`--pine #00f5a0`、`--radius 6px`；全局 `tabular-nums`，标题/数字等宽科技感。
- 面板采用「24px 青色栅格线 + 深蓝渐变 + 发光边框 + 内阴影」HUD 质感，覆盖 `.topbar / .card / .home-card / .result-main / .modal / .sound-panel / .scenery-card`；青蓝渐变主按钮、青色选中态山卡 / 生肖卡 / 分组 / 配乐按钮 / 弹窗选项、青绿时间胶囊与 toast、科技风等级圆环与名次徽章、青色描边的结算小窗与折叠区。
- 放在夜间模式样式之后，保证 16:00 后 `body.night-mode` 与 `data-ui="tech"` 共存时以科技皮肤为准；手机端切换按钮 9px 字号适配。

### 5. 验证
- **语法**：全部 JS `node --check` 通过。
- **单测（临时脚本）**：新增 `xs_round24_test.js` **25/25**（卡片 540 / 舞台 215 / 等级 34 / 小窗 84–140 / 手机 360、三按钮 `classic|原版,apple|仿苹果,tech|科技大数据`、皮肤读取与映射、toast、科技青色变量 / 栅格 / 覆盖组件、19 处 `?v=20261230c`、帮助 / 教程 / 首页 / README 文案）；回归 `xs_round23_test.js` 46/46、`xs_round22_test.js` 57/57、`xs_round21_test.js` 43/43、`xs_round20_test.js` 46/46、`xs_round19_test.js` 41/41、`xs_difficulty_test.js` 22/22、`xs_gm_coin_test.js` 39/39（旧版本断言升级为 `20261230c`）。
- **无头 Edge `cdp-wow-v8-r24.js`（1360×900 + 390×844）**：**22/22 通过，`CONSOLE_ERRORS []`**；含三套按钮切换 / 持久化 / 刷新后保持 / 青色 HUD 与栅格；登顶结算 540px、舞台 215px、等级 34px、小窗 ≤140px、名次小窗与 4 折叠、折叠展开；下山失败结算同尺寸与科技皮肤同步；手机端三按钮可见、结算 360px 无横向溢出。
- **截图目检**：`r24_home_classic / r24_home_apple / r24_home_tech / r24_result_summit_classic / r24_result_summit_tech / r24_result_descend_classic / r24_result_descend_tech / r24_mobile_home_tech / r24_mobile_result_tech`。
- **E2E 断言适配**：无头 Edge 中文最小字号为 12px，故小窗字号断言改为 CSS 声明与计算值 ≤12px；`background` 渐变简写使 `backgroundColor` 为透明，改断言 `backgroundImage` 与 `borderBottomColor`；皮肤切换后等待两帧 `requestAnimationFrame` 再读计算样式，避免 WebGL 高负载下的样式读取滞后。

### 6. 保存（2026-12-29）
- 本地 `xiangshan-climb-wow/` 为完整开发版；已整目录同步到 GitHub 绑定目录 `xiangshan-climb-3d/`（`diff -rq` 一致，排除 `.git` / `.workbuddy`）。
- **GitHub**：功能提交 `ee934be`（`feat: 登顶与下山失败结算再缩小50%、右上角新增科技大数据风格组成三套可切换界面`，4 个文件，+241 / −33）已推送 `origin/main`（`9f2c6ad..ee934be`，`git ls-remote origin HEAD` 核对为 `ee934becbf0f9c539b6d3fd328a57d7dcf727787`）。
- **线上**：本轮用户明确要求同步到 `https://beijing-mountain-climb-3d.app.workbuddy.host/?sharecode=OH7GEQEE2S`，已通过 `workbuddy_sites_deploy` 重新部署 `xiangshan-climb-3d/` 并核对线上 `?v=20261230c`、三套界面按钮与科技皮肤样式生效（同时包含第二十二、二十三、二十四轮全部改动）。

## 二十五、白天太阳云朵彩虹、登顶第一名飞机/越野车下山、31省赛车场与拳击馆（2026-12-29）

### 1. 需求
白天模式场景亮起来（太阳、云朵、彩虹），夜间模式仅 16:00 以后开启；暴雨仍有打雷。登顶第一名奖励坐飞机下山或坐越野车下山（定速巡航 / 手动开下去，普通视角 / 第一人称车内视角 / 远处视角）。山脚新设赛车场，登顶 2 座山后进入；每个省各有一条著名赛车场，北京金港赛场按实际地图制作；花 2 金币与 23 生肖同场开车，体验赛道与正式赛道一样、可碰撞、只跑一圈，拿到第一解锁拳击模式。拳击馆内围绳擂台 1V1 随机对打，重拳 / 组合拳 / 闪躲，20 秒，掉血多者失败。

### 2. 数据状态（`js/state.js` / `js/tracks.js`）
- 新增存档：`RACE_COST=2`、`BOXING_KEY='xs_boxing_unlocked_v1'`、`RACE_WIN_KEY='xs_race_wins_v1'`、`BOXING_WIN_KEY='xs_boxing_wins_v1'`；接口 `raceUnlocked(total>=2)`、`isBoxingUnlocked()`、`unlockBoxing()`（幂等，首次返回 true）、`loadRaceWins/addRaceWin`、`loadBoxingWins/addBoxingWin`。
- 新增 `js/tracks.js`：`LIST` 31 条与 `PROVINCE_ORDER` 一一对应；**北京金港赛道**按金港汽车公园实际平面轮廓手绘（26 控制点，2.39 km / 16 弯，600 m 主直道 + 2 号发夹 + S 弯 + 末端回头弯，`isGoldenport:true`）；上海国际赛车场「上」字型、珠海国际赛车场、宁波国际赛道手绘；其余省份按名称种子生成平滑无自交闭合曲线；`svgPath()` 输出赛道小地图 SVG 与起终点坐标；体验赛与正式赛共用同一份 `track.points`。

### 3. 3D 场景与车辆（`js/world.js` / `js/sports.js`）
- **白天亮化**：`makeSky()` 新增 `makeRainbow()`（7 条同心半透明 Torus 彩带）；`applyTime()` 白天分支提亮天空（sunLight ×1.18、hemi ×1.18、太阳圆盘 ×1.28、暖白光晕），夜间分支保留 16:00 后变暗；`applyWeather()` 与 `applyTime()` 仅在白天且无灾害、天气为 sunny/cloudy/windy 时显示彩虹；暴雨（downpour）与雷电（lightning）继续由累计时间驱动落雷并计数；`counts()` 暴露 `daylight / isNight / sunVisible / sunIntensity / cloudVisible / clouds / rainbowVisible / rainbowBands`。
- **冠军下山**：`buildTravelVehicles()` 新增军绿越野车 `jeep`（行李架 / 车顶灯 / 备胎）；`playChampionDescent('plane'|'jeep', {driveMode, cameraMode, onTick, done})` 沿 `trailCurve` 从进度 100 开到 0；飞机匀速飞行，越野车支持定速巡航（20%/s）与手动（油门 / 刹车 / 左右转横向偏移），相机三模式 `chase / fpv / far`，到山脚回调 `done`；导出 `setChampionCamera / setChampionDriveMode / setChampionInput / getChampionStatus / cancelChampionDescent`。
- **低帧率适配**：`world.tick()` 分离 `rawDt`（真实经过时间，clamp 1.0s）与 `dt`（动画平滑 0.05s）；冠军下山与 `XS_SPORTS.tick` 用 `rawDt` 分段（≤0.05s/步）推进，避免软件渲染 1–2 FPS 时比赛 / 下山动画按帧节流变慢。
- **赛车场 3D**（`js/sports.js`）：独立 `raceScene` / `raceCamera`，由 `world.renderExternal` 共用同一个 WebGLRenderer；沿闭合 `CatmullRomCurve3` 生成沥青路面、白线、红白路肩、格子起终线、拱门、轮胎墙、赛道外侧看台、远山、太阳云朵彩虹；玩家车 + 23 生肖车（CH.create 卡通驾驶员）同场一圈；近距碰撞弹开减速并计 `collisions`；三种视角与定速巡航 / 手动控制；完赛按「完赛时间 / 进度」排 24 人名次。
- **拳击馆 3D**：独立 `boxScene` / `boxCamera`；暗色拳击馆、阶梯观众席、双聚光灯、12×12 围绳擂台（四角柱 + 三层围绳）；玩家与随机生肖对手 `CH.create` 拳手（红 / 蓝拳套），20 秒倒计时；`boxingAction('heavy'|'combo'|'dodge')` —— 重拳 17 伤、组合拳 22 伤、闪躲 0.68s 免伤并给下一拳 ×1.35 反击；对手 AI 每 1.05–1.9s 随机出招；HP 归零或 20 秒到，比较剩余血量判定胜负（掉血多者失败）。

### 4. 控制器与界面（`js/main.js` / `js/render.js` / `index.html` / `styles.css`）
- `finish()` 登顶且 `result.rank === 1` 时先播 360° 环绕，再 `R.setScreen('descent')` 弹出 `#descentOverlay`：选飞机 / 越野车、三视角、定速巡航 / 手动 + 踏板 + 第一人称挡风框与方向盘仪表，抵达山脚后 `finalize()` 进结算；支持「直接结算」。
- 首页 `.sport-entries` 新增 `#raceEntryBtn`（登顶 2 座解锁）与 `#boxingEntryBtn`（赛车第一解锁）；`updateSportEntries()` 在 `showHome()` 同步状态。
- `#raceScreen`：31 省赛道下拉 + 赛道 SVG 小地图 + 赛道信息 + 2 金币开赛；`#raceLive` 实时 HUD（名次 / 时速 / 圈数 / 碰撞 / 赛道 / 进度）+ 三视角 + 巡航/手动 + 踏板 + 车内 HUD；`#raceResult` 第一名时 `S.unlockBoxing()` 并出现「🥊 进入拳击馆」。
- `#boxingScreen`：双方生肖 SVG 头像、血条、20 秒倒计时、重拳 / 组合拳 / 闪躲按钮、胜负结算（获胜 +1 金币）。
- `render.setScreen` 支持 `'race'` / `'boxing'`；键盘：赛车与越野车 W/S/A/D 或方向键、C 切视角、M 切驾驶模式；拳击 J/K/L；松开 keyup 释放输入。
- 版本升为 `?v=20261230d`（21 处引用：CSS 1 + 二维码 1 + 19 个 script，含新增 `tracks.js` / `sports.js`）；三套界面（原版 / 仿苹果 / 科技大数据）与夜间模式样式全部兼容新面板。

### 5. 验证
- **语法**：全部 JS `node --check` 通过。
- **单测（临时脚本）**：新增 `xs_round25_test.js` **42/42**（白天 16:00 限定 / 7 色彩虹 / 太阳云朵 / 暴雨打雷 / 冠军飞机越野车三视角与巡航手动 / 31 省赛道与 `PROVINCE_ORDER` 一致 / 北京金港实际轮廓 2.39 km 16 弯 / 上海上字型 / svgPath / 2 金币 23 生肖一圈可碰撞 / 赛车第一解锁拳击 / 20 秒重拳组合拳闪躲掉血多者失败 / `?v=20261230d` 21 处引用）；回归 `xs_round24_test.js` 25/25、`xs_round23_test.js` 46/46、`xs_round22_test.js` 57/57、`xs_round21_test.js` 43/43、`xs_round20_test.js` 46/46、`xs_round19_test.js` 41/41、`xs_difficulty_test.js` 22/22、`xs_gm_coin_test.js` 39/39（旧版本断言升为 `20261230d`、脚本引用数 21）。
- **无头 Edge `cdp-wow-v8-r25.js`（1360×900 + 390×844）**：**28/28 通过，`CONSOLE_ERRORS []`**：白天太阳/15 云/7 彩虹与 `sunIntensity 2.27`、白天暴雨落雷计数增长并收起彩虹、夜间限定收起彩虹与显示 🌙；登顶第一名越野车第一人称车内 / 远处视角与手动踏板、抵达山脚后进入结算，飞机下山与直接结算；31 省赛道选择与金港地图 SVG、上海切换、2 金币开赛 24 车一圈碰撞、夺冠解锁拳击馆；20 秒 1V1 重拳/组合拳/闪躲与胜负结算；手机端无横向溢出。
- **快速流程实测 `r25_race_boxing_check.js`**：金港一圈夺冠（碰撞 15 次 · 21.6 秒）→ 解锁拳击馆 → 6 拳 KO 顽皮猴（血量 39:0）并奖励 1 金币，`ERRORS []`。
- **截图目检**：`r25_home_day / r25_home_night / r25_champion_jeep_fpv / r25_champion_jeep_far / r25_champion_result / r25_race_goldenport / r25_race_chase / r25_race_fpv / r25_race_result / r25_boxing_ring / r25_boxing_action / r25_boxing_result / r25_mobile_boxing / r25_mobile_race`。
- **过程中修复**：① 软件渲染低帧率下 `dt` 被 clamp 到 0.05s，导致冠军下山 / 赛车一圈按模拟时间大幅变慢——分离 `rawDt` 并分段驱动；② 发车格 24 车重叠导致 83 次碰撞、玩家仅第 6 名——玩家后置发车、AI 速度 34–42.4 m/s、碰撞判定与减速收紧，巡航 50 m/s 可稳定夺冠且仍保留碰撞；③ 看台移至赛道外侧、夜间 / 科技皮肤下 `.btn-ghost` 与赛道下拉框提升对比度；④ E2E 落雷与飞机进度断言改为事件等待，避免软件渲染帧抖动误判。

### 6. 保存（2026-12-29）
- 本地 `xiangshan-climb-wow/` 为完整开发版，已整目录同步到 GitHub 绑定目录 `xiangshan-climb-3d/`（`diff -rq` 一致，排除 `.git` / `.workbuddy`）。
- **GitHub**：功能提交 `b3b6866`（9 个文件，+1751 / −41，新增 `js/tracks.js` 与 `js/sports.js`）已推送 `origin/main`；夜间下拉框对比度小修与本节省略写一并作为后续提交推送。
- **线上**：通过 `workbuddy_sites_deploy` 重新部署 `xiangshan-climb-3d/` 并核对 `?v=20261230d`、21 处引用、`tracks.js` / `sports.js`、金港赛道与拳击馆节点生效；分享链接：`https://beijing-mountain-climb-3d.app.workbuddy.host/?sharecode=OH7GEQEE2S`。




## 二十六、不默认夜间模式（主页可点击切换 · 仅 16:00 后夜间）· 仿苹果改名质感版 · 指定按钮黑色字体（2026-12-29）

### 1. 用户需求
- 不要默认夜间模式：主页的夜间模式可以点击但不是默认；进入游戏以后环境必须是白天；只有 16:00 以后为夜间模式。
- 主页「原版」与「仿苹果版」下，试听山峰解说、更改房间号、切换联机 / 离线同行、登录 GM、取消、进入游戏界面的下山离开、结算画面的返回选山界面 / 挑战下一座山 / 朗读结语、登录 GM 后的往后倒退 GM 无提示 / 离开下山 / 火车汽车飞机火箭，都换成黑色字体。
- 「仿苹果」改名为「质感版」。

### 2. 实现（`xiangshan-climb-wow/`，版本 `?v=20261230e` 共 21 处）
- `index.html`：`#nightPill` 从 `<span hidden>` 改为常驻可点击 `<button class="night-pill" id="nightPill" aria-pressed="false">☀ 白天模式</button>`；`#uiSwitch` 第二项按钮文案「仿苹果」→「质感版」（保留 `data-ui="apple"` 兼容旧存档）；首页说明与帮助文案同步。
- `js/world.js`：`isNightNow()` 自动判定从本机时钟 `new Date().getHours() >= 16` 改为**游戏时钟 `timeMinutes >= 480`**（08:00 出发 + 480 分钟 = 16:00，未到 16:00 绝不自动变暗），`nightOverride` 支持 `true/false/null` 手动切换与恢复自动；`applyTime()` 每帧同步 `#nightPill` 的 `hidden=false`、`on` 类、文案（☀ 白天模式 / 🌙 夜间模式）与 `aria-pressed`，避免渲染覆写主页开关。
- `js/main.js`：`UI_SKIN_NAMES.apple` 改「质感版」；`syncNightUI()` 常驻显示夜间开关并同步文案 / 状态；新增 `toggleNightUI()` 并绑定 `#nightPill` 点击（toast 提示、可随时切回白天）；`showHome()` / `startGame()` / `resumeGame()` 进入时统一 `W.setNightMode(false)` 保证环境白天；教程与帮助新增第 26 轮说明，`XS_MAIN` 导出 `toggleNightUI`。
- `styles.css`：`.night-pill` 改为可点击白天样式 + `.night-pill.on` 夜间样式，补质感版 / 科技大数据皮肤适配；追加第二十六轮黑色字体规则（作用域 `body:not([data-ui="tech"])`，覆盖上述全部指定 ID 与 `.gm-back-btn` / `.gm-travel-btn`，含 hover 与 kbd，科技大数据风格保留原青色 HUD 配色）。
- `README.md`：新增第二十六轮章节并同步三套界面、夜间模式与操作栏描述；`index.html` 19 个 script + CSS + 二维码共 21 处版本升 `?v=20261230e`。

### 3. 验证
- 静态契约单测 `xs_round26_test.js` **28/28**；往轮回归按新契约更新版本号 / 皮肤名 / 夜间断言后：round25 42/42、round24 25/25、round23 46/46、round22 57/57、round21 43/43、round20 46/46、round19 41/41。
- 无头 Edge `cdp-wow-v8-r26.js`（1360×900 + 390×844）**17/17、`CONSOLE_ERRORS []`**：本机 19 点打开仍默认白天（太阳 / 15 云 / 7 色彩虹）、主页夜间按钮点击开 / 关、游戏时钟 15:59 白天 & 16:00 自动夜间、质感版持久化、原版与质感版全部指定按钮 `rgb(0, 0, 0)`、进入游戏强制白天、结算三按钮黑色字体、手机端无溢出；截图 `r26_*` 6 张目检正常。
- 修复缺陷：① `world.js applyTime()` 每帧把 `#nightPill.hidden = !night` 导致主页按钮被隐藏、文案不随自动夜间更新 → 改为每帧同步常驻按钮文案与状态；② 进入游戏后开关文案未立即同步 → `showHome/startGame/resumeGame` 统一重置白天并由 `applyTime` 同步。

## 二十七、全屏无遮挡实景 · 赛车左右前后与右面刹车 · 主页三等大入口 · GM精简 · 亮底黑字（2026-12-29）

### 1. 用户需求
- 下山后不遮挡画面；火车 / 汽车 / 飞机 / 火箭与上山一样真实观看；赛车场补「左右前后 + 右面刹车」，按钮都在下面，中间不能有遮挡，不要提示掩盖；结算开飞机 / 开车下山全屏、结算再变小，一切不遮挡画面中间，提示也要变小。
- 所有亮色背景上的白色字体改黑色。
- 主页增加「山脚拳击馆」（赛车第一解锁 1V1 / 重拳组合拳闪躲 / 20 秒 / 掉血多者失败 / 馆内擂台），要求与「山脚赛车场」「整装出发」一样大但需要解锁。
- GM 账号删除饮用水、能量棒、热姜茶、创可贴和「往后倒退 GM 无提示」按钮，减少遮挡。
- 保存本地、更新 GitHub 与线上分享链接。

### 2. 实现（`xiangshan-climb-wow/`，版本 `?v=20261230f` 共 21 处）
- `index.html`：「整装出发 / 🏁 山脚赛车场 / 🥊 山脚拳击馆」统一 `btn-lg`；拳击馆按钮常驻显示（未解锁置灰）；`#racePedals` 与 `#descentPedals` 改为 5 键 `◀ 左转 / ⬆ 前进 / ⬇ 后退 / ▶ 右转 / 🛑 刹车`（刹车在最右并加 `.pedal-brake`）；删除 `#raceCockpit` / `#descentCockpit` 假座舱装饰；首页说明与帮助同步第 27 轮。
- `styles.css`：追加第二十七轮全覆盖样式——`.descent-overlay` 与 `.screen-result` 改为底部贴边紧凑栏（无居中卡片与全屏暗遮罩），结算卡缩至 390px 左下角、`.result-stage` 隐藏；`body[data-racing="1"]` 赛车全屏透明卡 + 顶部小 HUD + 底部控件；`.screen-boxing` 底部紧凑条；toast 缩小贴右下角、字幕贴左下、灾害横幅贴左上；`.home-actions` / `.sport-entries` 三入口等大（430×50）；GM 工具栏更紧凑；亮色/渐变亮色背景白字统一 `color:#000 !important`（深色底 toast / 字幕 / 科技大数据皮肤除外）；修正 `[hidden]` 被 `display:block !important` 覆盖导致残留浮层的缺陷。
- `js/main.js`：新增 `dataset.descent` / `dataset.racing` 状态驱动布局；去掉下山选择 / 出发 / 结束、赛车开赛、拳击开始与 GM 交通的居中遮挡提示；`updateSportEntries` 让拳击馆常驻显示并按解锁状态置灰；`syncDescentControls` / `updateRaceHud` 移除假座舱引用；键盘 W/S/X/A/D 支持前进 / 刹车 / 后退 / 左右转；帮助新增第 27 轮说明。
- `js/sports.js`、`js/world.js`：输入增加 `reverse`，手动驾驶前进 62 / 刹车 8 / 后退 -14（下山越野车 -8），进度钳制在 `[0,1]`；GM 火车 / 汽车 / 飞机 / 火箭及冠军下山继续使用同一全屏 3D 相机与山道实景。
- `js/render.js`：GM 账号下 `#backBtn`、`#supplyGrid`、`.supply-title` 全部隐藏（删除四补给与「往后倒退 GM 无提示」）。

### 3. 验证
- 静态契约单测 `xs_round27_test.js` **19/19**；往轮回归按第 27 轮新契约（版本 `20261230f`、质感版、常驻夜间按钮、无假座舱、拳击馆常驻）全部通过：round19–26 与 round25 42 项、round26 28/28。
- 无头 Edge `cdp-wow-v8-r27.js`（1360×900 + 390×844）**17/17、`CONSOLE_ERRORS []`**：三入口等大 430×50、亮底黑字全 `rgb(0,0,0)`、toast 贴右下 12px、赛车全屏 3D 且五键顺序正确并实测后退 -34 km/h、拳击底栏 713px 起、GM 补给与倒退按钮隐藏且汽车真实 3D 无提示、下山底栏 793px 起且五键齐全、结算卡 390×358 左下角且 3D 领奖台完整可见、手机端无溢出、8 张截图目检正常。
- 修复实测缺陷：第二十七轮布局 `display:block !important` 覆盖了全局 `[hidden]`，导致结算 / 拳击底栏残留在首页与赛车画面上 → 追加 `[hidden]` 高优先级规则彻底消除残留。

## 二十八、赛事景观与红绿灯 · 拳馆解锁与极简界面 · GM 999 · 配乐 2 倍速（2026-12-29）

### 1. 用户需求
- 组合拳 20 秒界面缩小且只有到拳馆才弹出；赛道增加树木、起点终点增加观众台，开始有红绿灯提醒；赛车控件改为右下角油门刹车、左下角左右方向；退出比赛按钮放右上角并加大。
- 拳击馆 5 金币解锁、赛车场 2 金币解锁；默认赛车前三可以进去或者金币 3 个可以进去；「山脚赛车场」更名「赛车场」、「山脚拳击馆」更名「拳击馆」。
- 登录 GM 账号后金币 999 不减少，所有赛车赛道可直接第一且比特别车快两倍。
- 登录登山页面时顶栏最上面山名、白天模式、原版/质感版/科技大数据等都隐藏，只剩时间与音乐；13 首配乐（卡农 / 菊次郎的夏天 / 月光奏鸣曲 / 夜曲 / 搁浅 / 蒲公英的约定 / 晴天 / 七里香 / 爱在西元前 / 夜间巡航等）速度加快一倍；每座山增加野猪、兔子、羚羊、鹿、老虎、熊猫、猴子与天空飞鸟。

### 2. 实现（`xiangshan-climb-wow/`，版本 `?v=20261230g` 共 21 处）
- `index.html`：更名「🏁 赛车场 / 🥊 拳击馆」；新增底部紧凑 `#boxingGate`（`🪙5 永久解锁并进入` / `🪙3 体验一场` / `取消`）；`#racePedals` 拆分为 `#racePedalsLeft`（左右方向）与 `#racePedalsRight`（油门 / 后退 / 最右刹车）；新增 `#raceStartLight` 顶部小灯提醒；`#descentPedals` 同步拆为左右两组；首页说明与帮助同步第 28 轮。
- `styles.css`：追加第二十八轮样式——`body[data-screen="playing"]` 顶栏隐藏山名 / 白天按钮 / 三 UI / 天气 / 帮助等，仅保留时间与 🎵 音乐（右对齐）；20 秒拳击界面缩至 520px 底条且 `body:not([data-screen="boxing"]) .screen-boxing { display:none !important }`；`body[data-racing="1"] .race-controls` 三栏贴底（左下方向、中央视角/驾驶、右下油门刹车），右上角「退出比赛」81×33 加大；红绿灯胶囊贴顶；`#boxingGate` 底部紧凑卡；新节点 `[hidden]` 高优先级规则。
- `js/state.js`：新增 `GM_COINS=999`、`GM_ACTIVE_KEY`、`isGmActive()/setGmActive()`；GM 时 `loadCoins()` 返回 999 且 `spendCoins/addCoins` 不改变存储值；新增 `BOXING_UNLOCK_COST=5`、`BOXING_TRY_COST=3`，`RACE_COST=2` 不变。
- `js/sports.js`：新增 `addTrackTree`（96 棵松树）、`addGrandstand`（起点两侧 + 终点共 3 座彩色观众看台）、`makeStartLights/setTrafficLights`（3D 红黄绿灯龙门架）；`startRace` 增加 4.2 秒 `countdown` 与 `gm` 标记，倒计时期间车辆不动、按红→黄→绿切换；GM 巡航 92 m/s、手动 104 m/s（约最快 AI 42 m/s 的 2.2 倍）且无视碰撞减速；`getRaceStatus()` 暴露 `countdown/lightPhase/gm/trees/stands/lamps/aiSpeedMax`。
- `js/main.js`：`isGmSession()` 统一判断 GM；`submitGmLogin()` 激活 GM 锁定 999、切回普通生肖或徒步大佬时解除；`updateCoinUI()` 显示 GM 999 锁定说明；`updateSportEntries()` 提供 5/3 金币与赛车前三提示；`openBoxingGate()/enterBoxingWithCoins()/enterBoxingNow()` 实现拳馆入口；`onRaceDone()` 前三名免费解锁拳击馆；`updateRaceHud()` 同步红绿灯胶囊与左右踏板；`startRaceNow()` 传 `gm: isGm`；帮助与教程文案更新。
- `js/render.js`：`setScreen()` 在 `playing` 时将 `#audioBtn` 切换为 🎵。
- `js/music.js`：`beatDur()` 返回 `rawBeatDur() * 0.5`，试听 `pbd` 同步减半，13 首配乐 2 倍速；导出 `beatDur/rawBeatDur`。
- `js/world.js`：`buildWildlife()` 每座山固定 7 种动物 + `birdGroup` 12 只飞鸟（晴好天气可见）。

### 3. 验证
- 静态契约单测 `xs_round28_test.js` **15/15**；往轮按第 28 轮契约更新版本号 / 场馆名 / 踏板布局 / 拳馆解锁后回归全绿（round19 41/41、round20 46/46、round21 43/43、round22 57/57、round23 46/46、round24 25/25、round25 42/42、round26 28/28、round27 19/19）。
- 无头 Edge `cdp-wow-v8-r28.js`（1360×900 + 390×844）**17/17、`CONSOLE_ERRORS []`**：三入口 430×50 且已更名、拳馆 3 金币体验 20 秒 HUD 仅馆内可见且 520px 底条、5 金币永久解锁、配乐 2 倍速、每山 7 动物 + 12 飞鸟、红绿灯倒计时与 96 树 / 3 看台 / 3 灯、左下方向右下油门刹车且中央零遮挡、退出比赛 81×33 右上、GM 999 消费不减、登山顶栏仅时间音乐、GM 全赛道第一且 294 vs 136 km/h、手机端无溢出；截图目检正常。
- 关键修正：E2E 低帧率下红绿灯 4.2 秒需按 `countdown === 0` 等待而非固定 sleep；`getComputedStyle(child).display` 在父级隐藏时仍返回子级自身值，顶栏显隐断言改用 `getClientRects().length`。
