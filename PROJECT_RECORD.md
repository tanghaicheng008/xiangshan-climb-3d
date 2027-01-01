
## 第三十轮 · 儿童版独立项目（kids-shan-climb，2026-12-31）

- 原版 `xiangshan-climb-wow/` 保持不动；新目录 `kids-shan-climb/` 为 3–6 岁 Q 版独立版本（body.kids 标识）。
- 主页：巨大「🚀 登山出发」按钮 + 选一座山 + 选一只生肖；顶部栏仅标题、Kevin Tang 二维码（qr-kids.svg）、白天/夜间、原版皮肤、时间、音乐按钮。
- 配乐仅前 3 首（penta 山野无声 / aotai 松林奇趣 / fresh 清新微风），music.js TRACK_ORDER 与 main.js MUSIC_TRACKS 同步收窄。
- 默认离线：房间号 / 联机切换 / 大厅入口全部移入 `#legacyNet` 隐藏兼容容器，JS 兼容引用不受影响。
- GM 隐藏登录：888 = 永久最高权限；001 = 一次性权限（本局登山结束在 finalize 中清除并回落生肖）。
- 开局：自动稳妥装备 + 简单难度，跳过装备 / 教学 / 难度弹窗；全屏走路横幅（#kidsIntroBanner，body.kids-walking 隐藏 HUD）约 4.2 秒走完后出界面。
- 动作慢 30%：characters.js stepDur ×1.3、world.js playLocomotion 返回时长 ×1.3。
- 界面缩小：左右 HUD zoom 0.5、弹窗 / 字幕 0.5、toast 0.55、结算 0.5、下山 0.7；`meta-grid` 隐藏，突出「下山离开」。
- 赛车：免费畅玩（跳过登顶解锁与金币）；GM 速度恰好 = 最快 AI 的 2 倍（85 内部单位 ≈ 272 km/h vs 136 km/h），巡航 / 手动下刹车（→0）、后退（-20）、转向全部管用。
- 拳击：免费畅玩；修复从赛车结算进拳馆时 `dataset.racing` / raceResult / raceLive 残留。
- 儿童激励：登顶 / 拳击获胜 +1 ⭐ 小星星（kids_star_v1），kidsPraise 鼓励提示。
- E2E `Temp/kids_e2e.js`：51/51 通过、控制台 0 报错（1360×900 + 390×844），覆盖上述全部契约；注意 GM 2 倍速完赛极快，退出按钮断言需在开赛早期执行。
- 发布：https://kids-shan-climb.app.workbuddy.host/?sharecode=VJXHAB4IEA （qr-kids.svg 已按真实链接重生成并二次部署）。本地提交 e110090；GitHub 新仓库因 MCP 无建仓权限 + 代理 SSL 阻断，待网络恢复后 `git push -u origin main`（远端需先建 `tanghaicheng008/china-mountain-kids-3d`）。
- 备份：`backups/kids-shan-climb-backup-20261231-1240.zip`。

## 第三十一轮 · 儿童版简化与解锁链（2026-12-31）

- 主页精简：删除顶部 `.kids-credit`（二维码 + Kevin Tang）、`#homeEyebrow` 副标题、「儿童版 · 3D」小字；`<h1>` 仅「中国名山登山记」；删除底部 `#coinLine` / `#resumeLine` / `#resumeBtn`；保留右上 `.home-credit`。布局统一居中（`.home-title-row` 纵排、标题/二维码/按钮/星星/记录全部居中）。
- 登山界面：顶栏仅时间 + 音乐，`body.kids[data-screen="playing"] .topbar` 42px（手机 40px）；`.hud-left` 容器 zoom 1、top 92px，子卡片 `zoom: .5`（修复路线详情被顶栏挡住/留白）；`.hud-right` 容器 zoom 1、子卡片 zoom .5；删除底部 `#descendBtn` / `#gmDescendBtn`，新增右上角 `#kidsDescendBtn`（赛道「退出比赛」同款，桌面 128×46 @ top 116 right 14，手机 106×40 @ top 154 right 8，位于兴致行下方不重叠）。
- 解锁链（state.js）：`RACE_COST=0`、`BOXING_UNLOCK_COST=2`、`BOXING_TRY_COST=2`、`raceUnlocked(total)=total>=1`；`unlockedProvinceCount(total)`：<2 为 0，≥2 为 31；`unlockedProvinces()` GM 返回全部。
- 难度（data.js）：简单 90% / 中等 50% / 地狱 10%；`allowedDifficulties()` 儿童版：累计登顶 <2 只能简单，≥2 三档全开；不加原版跨局 3 次限制；第一、二局 `difficultyChosen=true` 默认简单，第三局起开局弹难度选择。
- 首次指引（main.js）：`KIDS_TUTORIAL_STEPS` 6 步（稳步攀登 / 加快脚步 / 慢行赏景 / #supplyGrid / #kidsDescendBtn / 总结）；关闭仅 toast；`layoutTutorialStep` 按 zoom 链折算 `getBoundingClientRect`（子卡片 zoom .5 时 rect 为屏幕坐标的 2 倍），光斑与卡片精准对齐（桌面 + 手机实测）。
- 换山 / 生肖 / GM 面板：`#kidsPick` 原为 `hidden` 无入口（生肖 / 选山不可达），本轮新增 `#kidsPickBtn`（登顶 1 座或 GM 后显示，文案随累计登顶数变化）、`#kidsCurrentMountain`（今天要爬：地点 · 山名）、面板内 `#kidsPickBackBtn` 返回、`#kidsPickGoBtn`「就爬这座山，出发！」；`setKidsPick()` 控制 `#kidsPick` / `#kidsStartArea` 显隐，`showHome()` 回到第一步。
- 选山权限（main.js）：`kidsCanPickMountain()` — 北京 / 三山五岳需 ≥1 座（首座固定香山），31 省需 ≥2 座，隐藏山 GM 免费全开；`selectMountain()` 按场景 toast 拦截。
- 登顶结算文案：1 座 →「1 枚金币开启：卡通赛车场 + 北京全部名山 + 三山五岳」「生肖伙伴界面与 GM 账号入口也开启」；2 座 →「开启全国 31 省所有名山 + 中等 / 地狱难度」「用 2 枚金币就能开启卡通拳击馆」；每次登顶 ⭐ +1。
- 拳击（main.js）：`#boxingGate` 2 金币开启（`spendCoins(2)` + `unlockBoxing()`），GM 直接进入；赛车结算不再免费解锁拳击。
- GM（main.js / world.js）：888 永久 + 001 一次性（finalize 清除并回落生肖）；GM 火箭 / 飞机 / 汽车 / 火车 `gmTravel()` 分段量化 + 步声 + 特效直达山顶（`playTravel` 第 4 参 segs，tick 中 `tseg` 量化、followK 6.5，终点 1）。
- 资源版本号：`?v=kids2`（index.html 20 处）。
- 验证：`Temp/r31_e2e2.js` 63/63 通过、控制台 0 报错（1360×900 与 390×844；纵向 elementFromPoint 扫描校验路线/状态/操作栏/下山按钮位置与无横向溢出），另 `r31_tut.js` 验证指引光斑对齐。
- 线上：覆盖部署 `https://kids-shan-climb.app.workbuddy.host/?sharecode=VJXHAB4IEA`。
- 发布补丁：首次发布报 `no-start-entry`，按提示补 `package.json`（`scripts.start = "node server.js --host 0.0.0.0"`，无依赖），提交 0689ecd 后发布成功（同一链接 `?sharecode=VJXHAB4IEA`）；线上核对 index.html / js/main.js / styles.css 字节数与本地一致，无头浏览器访问线上运行 0 报错。

## 第三十二轮 · 电脑 / 手机界面放大与对齐（2026-12-31）

- 电脑端：`hud-left` 320px、取消子卡 zoom .5，路线卡显示剖面 / 节点 / 朗读（高约 331px），底部操作栏 `hud-right` 以 `left:50% + translateX(-50%)` 居中 640px 并放大节奏 / 补给按钮；`#kidsDescendBtn` top 156px；`.modal` zoom .75（+50%）；结算卡 320px 宽（原 195px，约 +64%）且三个主按钮 15–17px / 42–46px 高。
- 手机端：`openLobby()` 对儿童版直接返回且 `probe` 回调不再自动弹登录；首页 `kids-start-btn` 与 `kids-sport-entries` 等宽（max 430px）；`body.kids[data-screen="playing"] .topbar { display:none }`、`#app>.screen-play inset 0`、`hud-left top 4px`；体力/水分/兴致 13.5px + 10px 条；节奏按钮 15px / 54px；补给 24px 图标；GM 交通按钮 15px / 44px；`.modal` zoom .75；结算卡 320px；`descent-card` zoom 1 + 字号（约 146px 高，原约 70px）；生肖 / GM / 徒步大佬卡统一 140px 高、58px 头像；`#kidsDescendBtn` 由 `positionKidsDescendBtn()` 依据 HUD 底边 +10（最小 168px）动态定位，配合 ResizeObserver 与详情展开重排；toast/subtitle 按自身 zoom 折算后抬高（252 / 300px）避让操作栏；赛车隐藏 `#raceTrackPill` 使 HUD 单行，视角 / 驾驶按钮组用 `left:0;right:0;width:fit-content;margin:auto` 居中在 top 102px（避开退出比赛）。
- 坑：祖先带 zoom 的 fixed 元素（赛车在 `.race-card zoom .85` 内）上 CSS `transform: translateX(-50%)` 在该环境实测不生效（computed 为 identity），改用 `left:0/right:0 + width:fit-content + margin:auto` 居中；toast 的 `bottom` 会被自身 zoom 缩放，需按 zoom 折算偏移。
- 版本 `?v=kids3`；验证脚本 `Temp/r32_verify.js`（31 项断言：手机与桌面布局 / 尺寸 / 不重叠 / 指引光斑对齐）。

## 第三十三轮 · 全屏爬山 / 按钮统一缩小对齐 / 结算免下拉 / 难度与步数校准（2026-12-31）

- 电脑端（w1/w2/w3/w5/w7）：
  - 左上角「登山路线 · 景点标注」只保留标题行与「📋 详情」按钮，其余（进度条 / 剖面 / 节点 / 朗读 / 危险提示 / 缆车条 / 补给站条）全部 `display:none`，点「详情」仍可展开（`mobile-detail-open`）。
  - 节奏 4 按钮 + 补给 4 按钮 + GM 交通 4 按钮统一 4 列等高：桌面 44px 高 / 13px 字 / 147px 宽，隐藏 small / kbd / em / 补给标题，整体缩小约 30%；GM 交通与节奏按钮同尺寸对齐。
  - 结算卡放大到 `min(470px, calc(100vw - 24px))`、`max-height:none; overflow:visible`，成功 / 失败均一屏免下拉；「再爬一次 / 返回选山界面 / 挑战下一座山 / 朗读结语」`.result-actions` 移到 4 个折叠项（详细成绩 / 名次与排行 / 本山历史成绩 / 结算结语）上方。
  - 首页新增常驻入口 `#kidsPickBtn`（换一座山 · 生肖伙伴 · GM 登录，0 座即显示，居中 max-width 430 / 52px 高），`.zodiac-section` 常驻显示（未解锁生肖仍上锁），与手机端一致。
- 手机端（e2/e3/e4/e5）：action-card 内节奏 / 补给 / GM 交通三组按钮均 `repeat(4, minmax(0,1fr))`、40px 高 / 12px 字 / 86px 宽，隐藏 small / kbd / em / 补给标题；`#kidsPickBackBtn` 加大到 15.5px / 42px 高。
- 全屏爬山（w1 / e2 末条）：`startClimbFullscreen(ms)` 在 `doAdvance` 中 `paceId!=='rest' && animMs>0` 时给 body 加 `kids-climb-full`，`endClimbFullscreen()` 在计时结束 / showHome / startGame / finish 清理；CSS 隐藏 topbar、hud-left、hud-right、#kidsDescendBtn、toast、subtitle-bar、disaster-banner、tutorial-layer，`#app > .screen-play { inset: 0 !important; }`。桌面与手机、普通与 GM 同一逻辑。
- 缆车提示每局一次（普通 / GM 一致）：`state.cablePrompted`（createState 初始 false，loadGame 兼容）；`checkCablePrompt()` 在 `progress ∈ [cw.fromP, cw.toP)` 且未乘坐 / 未提示时一次性 toast「到达缆车起始站」并置 true；`renderCable` 仅在 `cablePrompted && !cableUsed && fromP-1 ≤ p ≤ fromP+20` 显示缆车条。
- 路线与难度校准（首座香山 80–400 局模拟）：
  - `D.kidsProgressMul()`：累计登顶 <1 → 1.6（首次路线缩短约 30%，平均 7 步通关），≥1 → 1.12（之后约 10.8 步）；`engine.applyEffects` 对 `e.progress` 乘该系数。
  - `DIFFICULTIES`：easy rate 90 / normal 50 / hell 5，desc 全部去掉百分比；`diffFactor` 儿童版再乘 easy ×0.78（有效 0.537）、normal ×0.905（有效 0.778）、hell ×0.70（有效 0.843）。
  - 模拟结果（`Temp/r33_sim2.js`）：首局简单 100% / 7 步；之后简单 100% / 10.8 步；中等 48.3% / 10.5 步；地狱 4.3% / 10 步；妙峰山中等 50%。界面（难度弹窗 / 帮助 / 结算）不再出现任何百分比。
- 体验：点击登山后「出发咯」横幅 `introMs = 1000`；儿童版休整 / 进站补给不弹观景遮罩（即时完成不卡顿）；点击行动自动收起首次指引；配乐 `randomizeMusic()` 儿童版固定 `penta`（山野无声），music.js 儿童页忽略本地缓存曲目；首页入口改名「赛车场」「拳击馆」（含开启提示 / 解锁 toast）。
- 验证：`Temp/r33_final_verify.js`（390×844 `mobile:false` + 1440×900）：手机首页 4 个按钮同宽 326 对齐、配乐 `penta`（山野无声）、zodiac 常驻；手机普通 4×86×40 对齐无溢出、GM 节奏 86×40 与交通 85×40 对齐无溢出、全屏 `kids-climb-full` 生效；桌面路线子项 0 个可见、8 按钮 4×147×44 同列对齐、全屏生效；`ERRS 0`。另 `r33_e2e.js` 验证休整即时 / 缆车只提示一次 / 补给站无卡顿，`r33_sim2.js` 验证通关率。
- 资源版本 `?v=kids4`（index.html 20 处）。
- 发布与保存：本地提交 `2e3535e`；`git push origin main` 因 `tanghaicheng008/china-mountain-kids-3d` 仓库不存在失败（GitHub 连接器建仓 403 无权限），已改用已有仓库 `tanghaicheng008/xiangshan-climb-3d` 的独立分支 `kids-shan-climb` 保存一份（本地已加远端别名 `gh-xiangshan`，后续可 `git push gh-xiangshan main:kids-shan-climb`）；备份 `backups/kids-shan-climb-backup-20261231-2310.zip`；线上已覆盖部署 `https://kids-shan-climb.app.workbuddy.host/?sharecode=VJXHAB4IEA`，线上 index/main/data 字节数与本地一致，线上无头冒烟 0 报错（`?v=kids4` 20 处、山野无声、换山入口、赛车场/拳击馆、4×86×40 对齐、全屏爬山生效）。


## 第三十四轮 · 海拔分档步数 / 难度 90·60·5 校准 / 补给站 50% / 下山离开缩小 / 赛车限速与撞车（2026-12-31）

- 步数按海拔固定（data.js `kidsTargetSteps(m)`）：<3000m → 7 步、<4000m → 8 步、<5000m → 10 步、<6000m → 12 步、<7000m → 14 步、<8000m → 16 步、≥8000m → 18 步；`kidsProgressMul()` 改为 `100 / (9 * 目标步数) * (1+1e-9)`，儿童版忽略生肖 `progressBonus`（`render.js` 隐藏该条），事件 / 分岔的进度增减在儿童版不生效（`engine.applyEffects` `stepCall` 标记），只由行走按钮推进 → 各海拔档样本 `min==max==目标步数`。
- 难度统一模型（data.js）：`KIDS_DIFF = { easyFirst: 0.87, easy: 0.805, normal: 0.882, hell: 1.032 }`；儿童版 `levelMul = D.kidsDiffMul(difficulty, easyFirst)`（不再叠加山体 `levelMul/diffMul`），`diffFactor` 兜底 `kidsDiffMul / levelMul`；`altitudeFactor` 儿童版压缩 `1 + (af-1)*0.25`；`state.kidsForm = 0.92–1.08` 每局随机起伏做平滑（旧 7 步下系数 0.745/0.746 之间通关率 100%→83% 的跃迁已消除）。`DIFFICULTIES.normal.rate` 50→60。
- 模拟（`Temp/r34_sim.js all`，香山 300–400 局，策略：体力/水分<45 补给、受伤贴、兴致<35 喝茶、体力<38 且可休整则休整、否则稳步）：首局简单 90.7%、之后简单 89%、中等 61.3%、地狱 5.5%；步数 7/8/10/12/14/16/18 全部精确；修复 `engine.advance` 休整上限用 `mountain.restLimit` 而非 `S.restLimitOf(state)` 的 bug。
- 补给站：`CONFIG.stationClosedChance: 0.5`（已是 50% 关门 = 50% 开门，核对未改）。
- 爬山界面「⛰ 下山离开」`#kidsDescendBtn` 缩小约 10%（styles.css 末尾）：桌面 128×46 → 115×41（min-width 115 / min-height 41 / padding 9 16 / 字号 14.5）；手机 118×44 → 106×40（min-width 101 / padding 8 12 / 字号 14），实测无溢出、不压 HUD。
- 赛车模式（sports.js）：
  - 常量 `RACE_BASE_SPEED=40`、`RACE_SPEED_MIN_MUL=0.9`、`RACE_SPEED_MAX_MUL=1.1`、`RACE_CRASH_CHANCE=0.10`、`RACE_GM_MUL=2.0`，并从 `XS_SPORTS` 导出。
  - 普通玩家巡航 100%（40）／手动油门 110%（44）、松油 90%（36）、刹车 0、后退 -14，行驶中与碰撞后都 `clamp` 在 36–44；11 位 AI 车手 `baseSpeed = 40×(0.9+rand×0.2)`，行驶中 `clamp(...,36,44)`；GM 账号 `gmSpeed = 2 × aiMaxSpeed`，巡航 / 油门 / 松油均 ≈ 其他车 200%，刹车与后退同样有效，且 GM 不撞车、无视车辆碰撞。
  - 撞车：每辆车开局 `rollCrash()`（10% 概率，撞车位置 `0.18–0.73` 赛程随机），到达后歪斜停在路上（`attachCrashFx` 车顶 💥，`updateRaceTransforms` 倾斜姿态，不再前进）；`onEvent({type:'crash'})` → `main.js` toast 提示；玩家撞车立即结束，`result.crashed=true / rank=total / first=false`，结算卡显示「💥 撞车了 / 车坏在路上了…」（儿童版激励文案）。
  - `getRaceStatus()` 新增 `baseSpeed/speedMin/speedMax/gmSpeed/gmRatio/playerSpeedMul/aiSpeedMin/aiSpeedMax/aiSpeeds/crashChance/crashCount/plannedCrashes/crashableCount/crashed/playerCrashed`。
- 验证（`Temp/r34_race2.js`，无头页面内同步 tick + 关闭渲染加速）：常量 40/0.9/1.1/0.1/2；普通巡航玩家 0.90–1.00、AI 全程 36–44 越界 0 次；GM `gmRatio=200`、巡航 2.00×（1.00–2.19）、手动油门 2.18×；普通手动 松油 0.90 / 油门 1.084 / 刹车 0；撞车样本 150 局 1800 辆 174 辆（9.7%）、GM 40 局 440 辆 45 辆（10.2%），平均每局约 1.1 辆；玩家撞车 `crashed:true rank 12/12 first:false`、7 次撞车事件含 1 次 `isPlayer`；GM 在 `crashChance=1` 下不撞车且第 1；撞坏的车 `u` 冻结不再变化。
- 验证（`Temp/r34_verify2.js`，390×844 + 1440×900 `mobile:false`）：`?v=kids5` 20 处、`?v=kids4` 0 处；手机下山离开 106.2×40、桌面 115×41，均无溢出 `overAll:0`；首页 / 爬山正常、总步数 7、走一步 steps=1 进度 14% 左右；`ERRS 0`。
- 资源版本 `?v=kids5`（index.html 20 处）；赛车规则文案改为「💥 可碰撞 · 偶尔有车撞坏在路上」。
- 收尾：本地提交 `d346bdc`；推送 `gh-xiangshan main:refs/heads/kids-shan-climb` 成功（`7d9576b..d346bdc`）；备份 `backups/kids-shan-climb-backup-20270101-0050.zip`；线上覆盖部署 `https://kids-shan-climb.app.workbuddy.host/?sharecode=VJXHAB4IEA`（sandbox `xlsgomnwc3vedlooswzdwed3kxhtebxpod4zpnva`，verified），带 sharecode 核对 index/main/data/engine/state/render/sports/styles 字节数与本地一致、线上 `?v=kids5` 20 处、赛车规则 4 条、`kidsTargetSteps` 575→7 / 8849→18、首局香山 7 步、下山离开 106.2×40、赛车常量 40/0.9/1.1/0.1/2、线上无头冒烟 0 报错。


## 第三十五轮 · 首次登顶后主页「继续攀登」直达选山 · 生肖页 / 全国 31 省首登即开启 / GM 可选任意山与生肖（2027-01-01）

- 主页主按钮（index.html `#startBtn`）：第一次成功登顶（累计登顶 ≥1）后，文案由「🚀 登山出发」变为「⛰ 继续攀登」（`dataset.mode = kids-continue`）；点击不再直接开爬，而是 `setKidsPick(true)` 打开下面「换一座山 · 生肖」页（`#kidsPick`），选好山 / 生肖后点「🚀 就爬这座山，出发！」进入游戏。0 座且未登录 GM 时仍为「🚀 登山出发」直接开爬。GM 账号登录期间（`isGmSession()`）同样显示「⛰ 继续攀登」并直达选山页（`updateKidsPickBtn` 同时维护两个按钮，`showHome` / `setKidsPick` / GM 登录退出都会刷新）。
- 全国 31 省：儿童版解锁门槛由「登顶 2 座」提前到「登顶 1 座」（state.js `unlockedProvinceCount`: n<1 → 0，否则 31；main.js `kidsCanPickMountain` province → total>=1）。主页换山按钮在 ≥1 座（或 GM）时显示「⛰ 换一座山（全国 31 省已开启）· 🐰 生肖 · 👑 GM」；选山页分组标签「🗺 全国 31 省 · 已解锁 31/31」、省份下拉 31 项；未解锁提示改为「登顶 1 座山开启」；首次登顶结算文案与提示同步（1 座 → 赛车场 + 北京全部名山 + 三山五岳 + 全国 31 省；2 座 → 中等 / 地狱难度 + 拳击馆）。
- GM 登录后（888 / 001）选山 · 生肖页：
  - `submitGmLogin` 成功后调用 `refreshKidsPickAfterGm()` 重建选山列表：分组标签 31/31、北京 15 座、31 省 315 座、隐藏山全部可选；生肖卡片不再有 🔒（全部可选），GM 卡片副标题显示「👑 已登录 · 任选山与生肖」。
  - GM 点击任意未解锁生肖（如蛇）：保持 GM 权限并选中该生肖（`setGmActive(gmWas && needGm)`；`startGame` 中 `isGm = isGmLike(selectedZodiac) || isGmActive`，若生肖本身非 GM 则给 `state` 打上 `gm:true / gmCompanion:true` 并补齐满体力水分兴致 100、功德 999、补给 99、必选装备与难度）；点回已解锁生肖（如鼠）则退出 GM、恢复普通账号，31 省重新上锁并把已选的高山回落为北京香山（`refreshKidsPickAfterGm`）；`startGame` 增加安全兜底，非 GM 不能带已上锁的山出发。
  - `isGmSession()` 增加 `&& !state.ended`，`showHome()` 标记 `state.ended = true`，避免上一局残留的 GM 状态影响主页解锁判断。
- 验证（`Temp/r35_verify.js` / `r35_verify2.js` / `r35_verify3.js`，本地 `?v=kids6`，390×844 + 1440×900，`ERRS 0`）：
  - 新号主页：「🚀 登山出发」/「换一座山 · 🐰 生肖伙伴 · 👑 GM 登录」；点主按钮直接进爬山（playing）；选山页 31 省上锁（「🔒 登顶 1 座山开启」，卡片 0 张 + 提示「再登顶 1 座就开启…」），生肖仅机灵鼠解锁。
  - 首登后主页：「⛰ 继续攀登」（kids-continue）/「换一座山（全国 31 省已开启）· 🐰 生肖 · 👑 GM」；点主按钮直接打开选山页（screen 仍为 home，panel=true，areaHidden=true）；分组标签「已解锁 31/31」、省份下拉 31 项、可切到黑龙江 / 西藏并选中（如 hlj1 大秃顶子山、xz1 珠穆朗玛峰），点「就爬这座山，出发！」进入爬山（mountainId=hlj1）；返回键回主页仍保持「继续攀登」。
  - GM（0 座）：登录后 31/31、北京 15 张卡片、lockedZodiac 0、GM 卡「👑 已登录 · 任选山与生肖」；选西藏珠峰 + 未解锁生肖蛇 → gmActive 保持 true、蛇卡 selected；出发后 `state.gm=true / gmCompanion=true / zodiacId='snake' / zodiacName='巧行蛇' / mountainId='xz1' / stamina=water=100 / merit=999 / supplies 99 / kitChosen / difficultyChosen`；回主页仍「继续攀登」并可直接再进选山页；点回鼠 → gmActive=false、31 省重新上锁、回落香山、主页恢复「🚀 登山出发」。桌面 1440×900 无横向溢出。
- 资源版本 `?v=kids6`（index.html 20 处）。
- 收尾：本地提交 `d0f327a`；推送 `gh-xiangshan main:refs/heads/kids-shan-climb` 成功（含上一轮文档提交 `c64da10`）；备份 `backups/kids-shan-climb-backup-20270101-0855.zip`；线上覆盖部署成功并带 sharecode 核对 index 38036 / main.js 178163 / render.js 53031 / state.js 28027 / styles.css 158394 与本地一致，线上 `?v=kids6` 20 处；线上无头冒烟（390×844）：新号「🚀 登山出发」、首登后「⛰ 继续攀登」点开直达选山页（31/31、省份 31 项）、GM 登录后 0 张锁卡且 15 张北京卡可选、点蛇保持 GM 选中，`ERRS 0`。
