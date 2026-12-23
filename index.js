/**
 * Skydive desktop collaboration for DSH.
 *
 * Three small contributions work together:
 * - a runtime skill that teaches the short observe-act-verify loop;
 * - a tool that publishes temporary coaching marks; and
 * - an app-cast overlay source that turns those marks into live preview graphics.
 *
 * The plugin stores only ephemeral annotation state. It never grants Computer Use
 * permissions, captures frames, or changes the user's system-input settings.
 */

const TOOL_NAME = 'skydive_annotate'
const OVERLAY_KEY = 'skydive-annotations'
const MARK_TONES = new Set(['focus', 'warn', 'ok'])
const MARK_TYPES = new Set(['box', 'ring', 'arrow', 'text'])

export const inject = ['tools', 'skills', 'appCastOverlays']

const SKILL_TEXT = `# Skydive 模式

Skydive 是一种协作式的桌面操作体验：把任务拆成很短的「观察 → 标注 → 操作 → 验证 → 说明」循环，让用户能实时看到进展，并在必要时直接在画面上得到提示。你不是屏幕录制器，也不是拥有额外权限的窗口管理器；你仍然是受 Computer Use 权限约束的助手。

## 开始前

1. 先完整加载 computer-use 技能，并遵守它。每次进入 Skydive 都先确认版本规则；如果无法读取 computer-use，就停止任何 cua 调用。
2. 若用户目标已清楚，直接开始，不要为了流程重复询问。若缺少会改变操作结果的关键信息，只问一个简短问题。用户已明确要求的低风险操作直接做；发送内容、删除重要数据、付款或其他不可逆或影响他人的操作仍需按 computer-use 规则先确认。
3. 检查一次 cua.getCapabilities()。只使用它声明的方法和键盘范围。若 sessionLocked 为真，停止界面操作并请用户解锁。若 systemInput 为 false，只使用窗口级方法，不传 useSystemInput，也不要擅自更改 DSH 权限设置；某些应用可能因此无法操作，遇到时如实说明。权限变化或重新连接后重新检查。
4. Computer Use 的应用授权由用户决定。等待用户的授权选择，不绕过、不重放失败输入。

## 每次循环

1. 选目标：需要时用 cua.listApps() 或 cua.findApps() 查找应用，再用 cua.getApp() 选择它并获得授权。随后 getWindows() 选一个明确的窗口。能用后台窗口消息完成时不要切换前台；确实需要时按 computer-use 的层级与激活规则处理。
2. 看现状：优先读取与任务相符的无障碍树；需要判断布局、图形、图像或非标准控件时用窗口截图。每次输入后重新观察，不根据旧截图或记忆盲点。保留同一 cua_run_code 环境中的 app/window 对象可以减少重选；句柄失效就重新创建。
3. 做小步：一次只改一个关键状态。点击前知道目标是什么，输入前确认焦点在哪里。需要滚动时让目标进入视野后再操作。不要用脚本、网页接口或别的工具绕过 CUA 操作用户的应用。
4. 验证：检查实际结果，而不是 dispatched 布尔值。失败时先重读新状态，再考虑替代操作；STALE_SNAPSHOT、WINDOW_CHANGED、SCREENSHOT_REQUIRED 等现象都要求重新观察。
5. 简短说明：在自然的助手消息边界用一两句话告诉用户「看到了什么、做了什么、下一步是什么」。不要公开冗长内部思考或堆砌原始坐标；用户是和你一起操作，不是读日志。

## 用实时画面带动讲解

DSH 的 Application cast 会在桌面应用中显示当前操作窗口的实时预览，Computer Use animations 会画出窗口边框和指针。你在预览上的标注用于把用户注意力指向具体控件或下一步。标注不发送点击、不改变焦点，也不是操作已完成的证据。

在引导用户自己操作、讲解界面或需要指出下一步时，先观察窗口，再调用 skydive_annotate：

- action 为 show 时提供 title（可省略）和 marks。每次最多 6 个 mark，通常 1–2 个就够，避免遮住你正在讲解的界面。
- windowId 可省略，默认使用本会话最近一次通过 CUA 触碰的窗口。显式传入时原样使用 CUA 返回的窗口 ID。
- 所有坐标都是整个窗口的归一化值 0–1，不是截图像素；x 向右增大，y 向下增大。用整张窗口截图来估算宽度、高度和位置，宁可留一点边距，也不要指向错误控件。
- box 和 ring 使用 x、y、w、h；box 是矩形框，ring 是椭圆圈注。arrow 从 x,y 指向 toX,toY，适合「从这里拖到那里」。text 在 x,y 显示一条短说明。所有类型都可加不超过 80 字的 label；尽量只写两三个词。
- tone 可选 focus（默认，青色）、warn（琥珀色）或 ok（绿色）。颜色只用于强调，不要把含义只交给颜色；在标题或标签里说清楚。
- 下一次 show 会替换旧标注；action 为 clear 时省略 windowId 清除本会话全部标注，传入 windowId 只清除该窗口。下一轮用户消息开始时标注也会自动清除。完成讲解或目标后可以主动清除。

一个可以照着改的调用参数：

    {
      "action": "show",
      "title": "先选中图层，再添加蒙版",
      "marks": [
        { "type": "box", "x": 0.08, "y": 0.24, "w": 0.22, "h": 0.06, "label": "图层", "tone": "focus" },
        { "type": "ring", "x": 0.72, "y": 0.12, "w": 0.14, "h": 0.08, "label": "添加蒙版", "tone": "ok" },
        { "type": "arrow", "x": 0.36, "y": 0.72, "toX": 0.45, "toY": 0.35, "label": "向右下拖动", "tone": "warn" }
      ]
    }

标注只画在当前轮次的 Application cast 桌面预览上，不写入模型上下文。预览关闭、超过空闲时限、进入下一轮或关闭 Application cast 后就看不到；同一轮次里若该窗口的预览重新出现，尚未清除的标注可能再次显示，直到下一次 show、clear 或新一轮用户消息。工具若报告没有实时预览，说明这次没有画上，也没有保存：确认已启用 Application cast、在桌面应用中使用并且刚刚对目标窗口做过获授权的 CUA 操作，然后把原因清楚地告诉用户。不要让模型为了显示标注而进行无关或未授权的操作；当前只能口头指引时也直说。

## 速度与「实时」的真实边界

模型只在调用 CUA 工具时收到显式截图；Application cast 的 15 FPS 预览帧只在本地显示，不会流入模型。这不是连续视频流，也不是音视频实时通话。

- 不要把未执行的步骤一次写成长篇脚本。对需要看中间画面的任务，每次操作后重新截图。只在步骤彼此确定且无需观察中间结果时，用 cua_run_code 批量完成。
- 用户若要求「观察几秒」「看看有什么变化」，可在同一个 cua_run_code 中先 getScreenshot，等待约 1 秒，再 getScreenshot，重复 2–3 次并用 inspect 按时间顺序展示，然后说明这是离散抽样。不要声称看到了没有抽到的瞬间。
- 外部键盘/鼠标对已观察窗口的交互可能由 Computer Use 作为活动提醒带回来；在下一次判断前重新看窗口。用户也可能直接改变界面或中途改变目标，以新消息和新画面为准。
- 用户若说「停」「别动了」或目标已达成，就停止操作。没有授权时不要为了「演示 Skydive」自动接管桌面。

## 语音

语音输入和朗读是另外安装的 DSH 可选插件，由用户点击麦克风或朗读控件使用。它们可能是点击式而非自动监听。不要承诺它们已经启用、会自动朗读每一条回复或能实时打断正在运行的程序；若用户问起，可指引用户查看 Plugins 中的 Voice input 和 Read aloud 状态。语音转成文字后仍是普通用户消息，按相同授权与操作规则处理。

## 收尾

达到用户目标后，用简短清单说明实际完成了什么、留下哪些更改、还有什么没做或没验证。如果标注还在且任务已结束，用 skydive_annotate 的 clear 清除。不要为了清理而关闭用户自己的窗口或撤销用户所做的更改。`

function compositeKey(sessionId, windowId) {
  return `${sessionId}\u0000${windowId}`
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key)
}

function expectRange(value, label, { min, max, exclusiveMin = false } = {}) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`skydive_annotate: ${label} must be a finite number.`)
  }
  if (value < min || value > max || (exclusiveMin && value === min)) {
    throw new Error(`skydive_annotate: ${label} must be between ${min} and ${max}.`)
  }
  return value
}

function optionalText(value, label, maxLength) {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'string') throw new Error(`skydive_annotate: ${label} must be a string.`)
  const text = value.trim()
  if (text.length > maxLength) throw new Error(`skydive_annotate: ${label} is longer than ${maxLength} characters.`)
  return text
}

function validateMark(raw, index) {
  const where = `marks[${index}]`
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error(`skydive_annotate: ${where} must be an object.`)
  }
  if (!MARK_TYPES.has(raw.type)) {
    throw new Error(`skydive_annotate: ${where}.type must be one of box, ring, arrow, text.`)
  }
  const mark = {
    type: raw.type,
    x: expectRange(raw.x, `${where}.x`, { min: 0, max: 1 }),
    y: expectRange(raw.y, `${where}.y`, { min: 0, max: 1 }),
  }
  if (raw.tone !== undefined) {
    if (!MARK_TONES.has(raw.tone)) throw new Error(`skydive_annotate: ${where}.tone must be focus, warn or ok.`)
    mark.tone = raw.tone
  }
  const label = optionalText(raw.label, `${where}.label`, 80)
  if (mark.type === 'arrow') {
    mark.toX = expectRange(raw.toX, `${where}.toX`, { min: 0, max: 1 })
    mark.toY = expectRange(raw.toY, `${where}.toY`, { min: 0, max: 1 })
    if (Math.hypot(mark.toX - mark.x, mark.toY - mark.y) < 0.01) {
      throw new Error(`skydive_annotate: ${where} is too short to read as an arrow.`)
    }
    if (label) mark.label = label
    return mark
  }
  if (mark.type === 'text') {
    if (!label) throw new Error(`skydive_annotate: ${where}.label is required for a text mark.`)
    mark.label = label
    return mark
  }
  mark.w = expectRange(raw.w, `${where}.w`, { min: 0, max: 1, exclusiveMin: true })
  mark.h = expectRange(raw.h, `${where}.h`, { min: 0, max: 1, exclusiveMin: true })
  if (mark.x + mark.w > 1.000001 || mark.y + mark.h > 1.000001) {
    throw new Error(`skydive_annotate: ${where} extends outside the window; keep x + w and y + h at most 1.`)
  }
  mark.w = Math.min(mark.w, 1 - mark.x)
  mark.h = Math.min(mark.h, 1 - mark.y)
  if (label) mark.label = label
  return mark
}

function validateShowArgs(args) {
  let title
  if (hasOwn(args, 'title')) title = optionalText(args.title, 'title', 70)
  if (title === '') title = undefined
  if (!Array.isArray(args.marks)) throw new Error('skydive_annotate: action "show" requires a marks array.')
  if (args.marks.length > 6) throw new Error('skydive_annotate: at most 6 marks are allowed in one call.')
  const marks = args.marks.map(validateMark)
  if (JSON.stringify(marks).length > 8192) throw new Error('skydive_annotate: annotation payload is too large.')
  return { title, marks }
}

const MARKS_SCHEMA = {
  type: 'array',
  maxItems: 6,
  description: 'Coaching marks in normalized window coordinates. show replaces the current overlay; an empty array clears like action "clear".',
  items: {
    type: 'object',
    additionalProperties: false,
    required: ['type', 'x', 'y'],
    properties: {
      type: {
        type: 'string',
        enum: ['box', 'ring', 'arrow', 'text'],
        description: 'box/ring outline an area; arrow points from x,y to toX,toY; text pins a label at x,y.',
      },
      x: { type: 'number', minimum: 0, maximum: 1, description: 'Normalized horizontal position of the top-left/start/label anchor.' },
      y: { type: 'number', minimum: 0, maximum: 1, description: 'Normalized vertical position of the top-left/start/label anchor.' },
      w: { type: 'number', minimum: 0, maximum: 1, description: 'For box/ring: normalized width. Required there and x + w must stay at most 1.' },
      h: { type: 'number', minimum: 0, maximum: 1, description: 'For box/ring: normalized height. Required there and y + h must stay at most 1.' },
      toX: { type: 'number', minimum: 0, maximum: 1, description: 'For arrow: normalized x of the arrowhead tip.' },
      toY: { type: 'number', minimum: 0, maximum: 1, description: 'For arrow: normalized y of the arrowhead tip.' },
      label: { type: 'string', maxLength: 80, description: 'Short callout shown beside the mark. Required for text.' },
      tone: { type: 'string', enum: ['focus', 'warn', 'ok'], description: 'Semantic emphasis; pair it with wording rather than relying on color alone.' },
    },
  },
}

const OUTPUT_SCHEMA = {
  type: 'object',
  required: ['ok', 'message'],
  properties: {
    ok: { type: 'boolean' },
    action: { type: 'string' },
    windowId: { type: 'string' },
    count: { type: 'integer' },
    visible: { type: 'boolean' },
    message: { type: 'string' },
  },
}

function resultMessage(value) {
  return typeof value === 'object' && value !== null && typeof value.message === 'string'
    ? value.message
    : 'Skydive overlay state changed.'
}

/**
 * Install the Skydive skill, annotation tool and live-preview overlay source.
 * @param {import('@deepseek-ai/cordis').Context} ctx Cordis context of this bundle row.
 */
export function apply(ctx) {
  /** @type {Map<string, Map<string, {version: number, title?: string, marks: object[]}>>} */
  const states = new Map()
  /** @type {Map<string, Map<string, Set<{changed: (overlay: object | undefined) => void}>>>} */
  const watchers = new Map()
  /** @type {Map<string, string>} */
  const lastWindow = new Map()
  let version = 0
  const warn = (error) => { ctx.logger?.warn?.(error) }

  const readState = (sessionId, windowId) => states.get(sessionId)?.get(windowId)

  const snapshotFor = (sessionId, windowId) => {
    const state = readState(sessionId, windowId)
    if (!state) return undefined
    return {
      data: {
        revision: state.version,
        title: state.title ?? '',
        marks: JSON.stringify(state.marks),
      },
    }
  }

  const visibleIn = (sessionId, windowId) => (watchers.get(sessionId)?.get(windowId)?.size ?? 0) > 0

  const notify = (sessionId, windowId) => {
    const targets = watchers.get(sessionId)?.get(windowId)
    if (!targets) return
    const snapshot = snapshotFor(sessionId, windowId)
    for (const target of [...targets]) {
      try { target.changed(snapshot) } catch (error) { warn(error) }
    }
  }

  const clearWindow = (sessionId, windowId) => {
    const perSession = states.get(sessionId)
    const removed = perSession?.delete(windowId) ?? false
    if (perSession && perSession.size === 0) states.delete(sessionId)
    notify(sessionId, windowId)
    return removed
  }

  const clearSession = (sessionId) => {
    const perSession = states.get(sessionId)
    const count = perSession?.size ?? 0
    states.delete(sessionId)
    for (const targets of watchers.get(sessionId)?.values() ?? []) {
      for (const target of [...targets]) {
        try { target.changed(undefined) } catch (error) { warn(error) }
      }
    }
    return count
  }

  ctx.effect(() => ctx.skills.register({
    name: 'skydive',
    description: '以短反馈循环协作操作桌面：观察、操作、验证，并在 Application cast 的实时窗口预览上添加可读标注。',
    whenToUse: '用户说 Skydive、让你手把手教 TA 操作桌面软件、要你边操作边在屏幕上圈画指引，或点击输入框旁的 Skydive 按钮时。',
    source: 'runtime',
    invocation: { modelInvocable: true, userInvocable: true },
    content: SKILL_TEXT,
  }), 'dsh-skydive.skill')

  ctx.effect(() => ctx.appCastOverlays.register({
    key: OVERLAY_KEY,
    watch(target, changed) {
      const { sessionId, windowId } = target
      let perSession = watchers.get(sessionId)
      if (!perSession) watchers.set(sessionId, perSession = new Map())
      let targets = perSession.get(windowId)
      if (!targets) perSession.set(windowId, targets = new Set())
      const targetEntry = { changed }
      targets.add(targetEntry)
      try { changed(snapshotFor(sessionId, windowId)) } catch (error) { warn(error) }
      let active = true
      return () => {
        if (!active) return
        active = false
        targets.delete(targetEntry)
        if (targets.size === 0) perSession.delete(windowId)
        if (perSession.size === 0) watchers.delete(sessionId)
      }
    },
  }), 'dsh-skydive.overlay-source')

  ctx.effect(() => ctx.tools.register({
    name: TOOL_NAME,
    description: 'Draw up to 6 temporary, non-interactive coaching marks over the live preview of an authorized Computer Use window, or clear marks. Requires an attached live Application cast preview in DSH Desktop; without one the call fails and stores nothing. Coordinates are normalized to the whole window (0..1), not screenshot pixels. It does not click, type or grant access; marks appear only while the Desktop window preview exists and clear when the next turn starts.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: { type: 'string', enum: ['show', 'clear'], description: 'show publishes a new overlay snapshot; clear removes marks.' },
        windowId: { type: 'string', description: 'Opaque CUA window id. Omit to use this session\'s most recently touched window (or, for clear, every window).' },
        title: { type: 'string', maxLength: 70, description: 'Optional short instruction pinned at the top of the overlay.' },
        marks: MARKS_SCHEMA,
      },
      required: ['action'],
    },
    output: {
      schema: OUTPUT_SCHEMA,
      render(_args, value) {
        return [{ type: 'text', text: resultMessage(value) }]
      },
    },
    isConcurrencySafe: () => false,
    async execute(args, exec) {
      const sessionId = exec.agent?.id
      if (!sessionId) throw new Error('skydive_annotate: an active session is required.')
      if (typeof args !== 'object' || args === null || Array.isArray(args)) {
        throw new Error('skydive_annotate: arguments must be an object.')
      }
      const requestedWindow = hasOwn(args, 'windowId') ? optionalText(args.windowId, 'windowId', 512) : undefined
      if (requestedWindow === '') throw new Error('skydive_annotate: windowId must not be blank.')

      if (args.action === 'clear') {
        if (requestedWindow !== undefined) {
          const removed = clearWindow(sessionId, requestedWindow)
          return {
            ok: true,
            action: 'clear',
            windowId: requestedWindow,
            count: removed ? 1 : 0,
            visible: visibleIn(sessionId, requestedWindow),
            message: removed ? '已清除该窗口的 Skydive 标注。' : '该窗口当前没有 Skydive 标注。',
          }
        }
        const count = clearSession(sessionId)
        return {
          ok: true,
          action: 'clear',
          count,
          message: count > 0 ? '已清除当前会话的全部 Skydive 标注。' : '当前会话没有 Skydive 标注。',
        }
      }

      if (args.action !== 'show') throw new Error('skydive_annotate: action must be "show" or "clear".')
      if (Array.isArray(args.marks) && args.marks.length === 0) {
        const windowId = requestedWindow ?? lastWindow.get(sessionId)
        if (!windowId) return { ok: true, action: 'clear', count: 0, message: '没有可清除的 Skydive 标注。' }
        const removed = clearWindow(sessionId, windowId)
        return {
          ok: true,
          action: 'clear',
          windowId,
          count: removed ? 1 : 0,
          visible: visibleIn(sessionId, windowId),
          message: removed ? '已清除该窗口的 Skydive 标注。' : '该窗口当前没有 Skydive 标注。',
        }
      }

      const { title, marks } = validateShowArgs(args)
      const windowId = requestedWindow ?? lastWindow.get(sessionId)
      if (!windowId) {
        throw new Error('skydive_annotate: no target window is known for this session. First observe the intended window with Computer Use, or pass its windowId.')
      }
      let perSession = states.get(sessionId)
      if (!perSession) states.set(sessionId, perSession = new Map())
      if (!visibleIn(sessionId, windowId)) {
        throw new Error('skydive_annotate: no live window preview is attached to this window, so nothing was drawn or saved. Use DSH Desktop with Application cast enabled, observe the target window with Computer Use first, then retry. Tell the user if marks cannot be shown.')
      }
      perSession.set(windowId, { version: ++version, title, marks })
      notify(sessionId, windowId)
      return {
        ok: true,
        action: 'show',
        windowId,
        count: marks.length,
        visible: true,
        message: `已在窗口预览上显示 ${marks.length} 个 Skydive 标注。下一次 show、clear 或新一轮用户消息会替换/清除它。`,
      }
    },
  }), 'dsh-skydive.tool')

  ctx.on('cua/operation-prepare', ({ sessionId, windowId }) => {
    if (windowId) lastWindow.set(sessionId, windowId)
  })
  ctx.on('cua/operation-submit', ({ sessionId, target }) => {
    if (target?.windowId) lastWindow.set(sessionId, target.windowId)
  })
  ctx.on('session/event', (session, event) => {
    if (event.type === 'turn/start') clearSession(session.id)
  })
  ctx.on('agent/disposed', ({ agent }) => {
    clearSession(agent.id)
    lastWindow.delete(agent.id)
  })

  ctx.effect(() => () => {
    states.clear()
    watchers.clear()
    lastWindow.clear()
  }, 'dsh-skydive.state-cleanup')
}
