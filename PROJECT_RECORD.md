# 北京名山登顶记 3D · 项目记录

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
