window.__ModuleLoader__.load({
  id: '@local/dsh-skydive',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'skydive'

    const en = {
      triggerTitle: 'Fill in the Skydive starter message (you confirm before sending)',
      triggerLabel: 'Fill in Skydive starter',
      starter: 'Use Skydive mode to help me work on my desktop. Load the skydive skill first, tell me when you are ready, and ask what I want to accomplish before taking action.',
    }
    const zh = {
      triggerTitle: '在输入框填入 Skydive 启动消息（由你确认发送）',
      triggerLabel: '填入 Skydive 启动指令',
      starter: '请用 Skydive 模式协助我操作桌面。先加载 skydive 技能，准备好后告诉我，并在动手前先问我这次想完成什么。',
    }

    const TRIGGER_CSS = [
      '.dsh-skydive-trigger{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 9px 0 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;font-weight:600;line-height:1;white-space:nowrap;cursor:pointer;transition:background-color 120ms ease,border-color 120ms ease,color 120ms ease;}',
      '.dsh-skydive-trigger:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary);}',
      '.dsh-skydive-trigger:active:not(:disabled){background:var(--dsw-alias-bg-layer-1);}',
      '.dsh-skydive-trigger:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px;}',
      '.dsh-skydive-trigger:disabled{opacity:.46;cursor:default;}',
      '.dsh-skydive-glyph{display:block;flex:none;}',
      '@media (max-width:640px){.dsh-skydive-trigger{padding:0 7px;}.dsh-skydive-trigger-label{display:none;}}',
      '@media (prefers-reduced-motion:reduce){.dsh-skydive-trigger{transition:none;}}',
    ].join('')

    const TONE = {
      focus: '#55D7FF',
      warn: '#FFBA52',
      ok: '#6EE7B7',
    }
    const UNDER = 'rgba(3, 7, 18, 0.68)'
    const FONT = '"Segoe UI", "Microsoft YaHei", system-ui, sans-serif'

    function Glyph() {
      return h(
        'svg',
        {
          className: 'dsh-skydive-glyph',
          width: 16,
          height: 16,
          viewBox: '0 0 36 36',
          fill: 'none',
          'aria-hidden': true,
        },
        h('path', {
          d: 'M4.25 18C8.25 11.1 12.8 8.1 18 8.1C23.2 8.1 27.75 11.1 31.75 18C27.75 24.9 23.2 27.9 18 27.9C12.8 27.9 8.25 24.9 4.25 18Z',
          stroke: '#62DDEB',
          strokeWidth: 2.4,
          strokeLinejoin: 'round',
        }),
        h('circle', { cx: 18, cy: 18, r: 4.2, stroke: '#51CFDB', strokeWidth: 1.5, opacity: 0.8 }),
        h('path', {
          d: 'M17.15 14.4L27.1 18.85L22.4 20.55L20.65 25.05L17.15 14.4Z',
          fill: '#7496FF',
          stroke: '#162744',
          strokeWidth: 1.15,
          strokeLinejoin: 'round',
        }),
      )
    }

    function Trigger({ inputActions, useInput, t }) {
      const input = useInput((state) => state)
      const disabled = !inputActions || !input || input.phase !== 'plain'
      const onClick = React.useCallback(() => {
        if (disabled) return
        const draft = (input.draft || '').trim()
        if (/^\/skydive(?:\s|$)/.test(draft)) return
        const next = draft ? '/skydive ' + draft : '/skydive ' + t('starter')
        inputActions.setDraft(next)
      }, [disabled, input?.draft, inputActions, t])

      return h(
        React.Fragment,
        null,
        h('style', { key: 'trigger-style' }, TRIGGER_CSS),
        h(
          'button',
          {
            type: 'button',
            className: 'dsh-skydive-trigger',
            onClick,
            disabled,
            title: t('triggerTitle'),
            'aria-label': t('triggerLabel'),
          },
          h(Glyph, { key: 'glyph' }),
          h('span', { className: 'dsh-skydive-trigger-label' }, 'Skydive'),
        ),
      )
    }

    function readMarks(raw) {
      if (typeof raw !== 'string') return []
      try {
        const parsed = JSON.parse(raw)
        return Array.isArray(parsed) ? parsed.slice(0, 6) : []
      } catch (_error) {
        return []
      }
    }

    const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max))
    const finiteUnit = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1

    function Annotations({ data, width, height }) {
      if (!data || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null
      const marks = readMarks(data.marks)
      const title = typeof data.title === 'string' ? data.title.trim() : ''
      if (marks.length === 0 && !title) return null

      const unit = Math.max(0.8, Math.min(1.35, Math.min(width, height) / 220))
      const line = 2.4 * unit
      const underWidth = 5.4 * unit
      const fontSize = Math.max(11, Math.min(13, 11.2 * unit))
      const titleFontSize = fontSize + 1
      const padX = 8 * unit
      const padY = 4 * unit
      const lineHeight = 1.32
      // Reserve two lines for every tag so a wrapped last row cannot be clipped.
      const tagHeight = fontSize * lineHeight * 2 + padY * 2 + 2
      const titleHeight = titleFontSize * lineHeight * 2 + padY * 2 + 4
      const geometry = []
      const labels = []
      const placed = []

      const estimateTextWidth = (text, size) => {
        let units = 0
        for (const ch of text) {
          const cp = ch.codePointAt(0) || 0
          if (cp >= 0x2e80 || (cp >= 0x1100 && cp <= 0x115f) || (cp >= 0xac00 && cp <= 0xd7a3)) units += 1
          else if (/\s/.test(ch)) units += 0.33
          else if (/[MW@#%&]/.test(ch)) units += 0.82
          else if (/[A-Z]/.test(ch)) units += 0.68
          else units += 0.57
        }
        return units * size
      }

      const overlapArea = (a, b) =>
        Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
        * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))

      const addTag = (key, label, left, top, color, titleStyle) => {
        if (!label) return
        const size = titleStyle ? titleFontSize : fontSize
        const px = titleStyle ? padX + 1 : padX
        const py = titleStyle ? padY + 1 : padY
        const maxW = Math.max(48, Math.min(width - 8, width * (titleStyle ? 0.72 : 0.56)))
        const wanted = clamp(estimateTextWidth(label, size) + px * 2 + 2, 48, maxW)
        const safeHeight = titleStyle ? titleHeight : tagHeight
        let best = null
        let bestOverlap = Infinity
        const shiftsY = [0, -(safeHeight + 5 * unit), safeHeight + 5 * unit, -(safeHeight * 2 + 8 * unit)]
        const shiftsX = [0, 12 * unit, -24 * unit, 40 * unit, -48 * unit]

        for (const dy of shiftsY) {
          for (const dx of shiftsX) {
            const nextLeft = clamp(left + dx, 4, Math.max(4, width - wanted - 4))
            const nextTop = clamp(top + dy, 4, Math.max(4, height - safeHeight - 4))
            const rect = { left: nextLeft, top: nextTop, right: nextLeft + wanted, bottom: nextTop + safeHeight }
            let overlap = 0
            for (const other of placed) overlap += overlapArea(rect, other)
            if (overlap < bestOverlap) {
              best = rect
              bestOverlap = overlap
              if (overlap === 0) break
            }
          }
          if (bestOverlap === 0) break
        }

        placed.push(best)
        labels.push(
          h(
            'div',
            {
              key,
              style: {
                position: 'absolute',
                left: best.left,
                top: best.top,
                width: wanted,
                maxWidth: Math.max(36, width - best.left - 4),
                boxSizing: 'border-box',
                padding: `${py}px ${px}px`,
                border: `1px solid ${color}`,
                borderRadius: 6 * unit,
                background: 'rgba(8, 13, 24, 0.91)',
                boxShadow: '0 2px 10px rgba(0, 0, 0, 0.38)',
                color: '#F8FAFC',
                fontFamily: FONT,
                fontSize: size,
                fontWeight: titleStyle ? 700 : 600,
                lineHeight,
                whiteSpace: 'normal',
                overflowWrap: 'anywhere',
                display: '-webkit-box',
                WebkitBoxOrient: 'vertical',
                WebkitLineClamp: 2,
                overflow: 'hidden',
              },
            },
            label,
          ),
        )
      }

      if (title) {
        addTag('skydive-title', title, 8, 7, TONE.focus, true)
      }

      marks.forEach((mark, index) => {
        if (!mark || typeof mark !== 'object' || !finiteUnit(mark.x) || !finiteUnit(mark.y)) return
        const color = TONE[mark.tone] || TONE.focus
        const x = mark.x * width
        const y = mark.y * height
        const label = typeof mark.label === 'string' ? mark.label.trim().slice(0, 80) : ''

        if (mark.type === 'box' || mark.type === 'ring') {
          if (!finiteUnit(mark.w) || !finiteUnit(mark.h) || mark.w <= 0 || mark.h <= 0) return
          const w = Math.min(mark.w, 1 - mark.x) * width
          const hh = Math.min(mark.h, 1 - mark.y) * height
          if (w <= 0 || hh <= 0) return
          if (mark.type === 'box') {
            geometry.push(
              h('rect', {
                key: 'u' + index,
                x, y, width: w, height: hh, rx: 7 * unit, fill: color, fillOpacity: 0.11,
                stroke: UNDER, strokeWidth: underWidth,
              }),
              h('rect', {
                key: 'b' + index,
                x, y, width: w, height: hh, rx: 7 * unit, fill: 'none',
                stroke: color, strokeWidth: line,
              }),
            )
          } else {
            const cx = x + w / 2
            const cy = y + hh / 2
            geometry.push(
              h('ellipse', {
                key: 'u' + index, cx, cy, rx: w / 2, ry: hh / 2,
                fill: color, fillOpacity: 0.08, stroke: UNDER, strokeWidth: underWidth,
              }),
              h('ellipse', {
                key: 'r' + index, cx, cy, rx: w / 2, ry: hh / 2,
                fill: 'none', stroke: color, strokeWidth: line,
              }),
            )
          }
          if (label) {
            const above = y - tagHeight - 5 * unit
            addTag('label' + index, label, x, above < 4 ? y + 5 * unit : above, color, false)
          }
          return
        }

        if (mark.type === 'arrow') {
          if (!finiteUnit(mark.toX) || !finiteUnit(mark.toY)) return
          const toX = mark.toX * width
          const toY = mark.toY * height
          const dx = toX - x
          const dy = toY - y
          const length = Math.hypot(dx, dy)
          if (length < 2 * unit) return
          const ux = dx / length
          const uy = dy / length
          const head = Math.min(14 * unit, length * 0.44)
          const wing = Math.min(7 * unit, length * 0.25)
          const baseX = toX - ux * head
          const baseY = toY - uy * head
          const arrowPoints = [
            `${toX},${toY}`,
            `${baseX - uy * wing},${baseY + ux * wing}`,
            `${baseX + uy * wing},${baseY - ux * wing}`,
          ].join(' ')
          geometry.push(
            h('line', { key: 'au' + index, x1: x, y1: y, x2: toX, y2: toY, stroke: UNDER, strokeWidth: underWidth, strokeLinecap: 'round' }),
            h('line', { key: 'al' + index, x1: x, y1: y, x2: toX, y2: toY, stroke: color, strokeWidth: line, strokeLinecap: 'round' }),
            h('polygon', { key: 'apu' + index, points: arrowPoints, fill: UNDER, stroke: UNDER, strokeWidth: underWidth, strokeLinejoin: 'round' }),
            h('polygon', { key: 'ap' + index, points: arrowPoints, fill: color, stroke: color, strokeWidth: line * 0.55, strokeLinejoin: 'round' }),
            h('circle', { key: 'ad' + index, cx: x, cy: y, r: 3.2 * unit, fill: color, stroke: UNDER, strokeWidth: 2 * unit }),
          )
          if (label) {
            const preferredTop = toY - tagHeight - 9 * unit
            addTag('label' + index, label, toX + 9 * unit, preferredTop < 4 ? toY + 10 * unit : preferredTop, color, false)
          }
          return
        }

        if (mark.type === 'text') {
          if (label) {
            geometry.push(h('circle', { key: 'td' + index, cx: x, cy: y, r: 3.5 * unit, fill: color, stroke: UNDER, strokeWidth: 2 * unit }))
            addTag('label' + index, label, x + 8 * unit, y + 5 * unit, color, false)
          }
        }
      })

      if (geometry.length === 0 && labels.length === 0) return null

      const spoken = [title, ...marks.map((mark) =>
        mark && typeof mark === 'object' && typeof mark.label === 'string' ? mark.label.trim().slice(0, 80) : '',
      )].filter(Boolean).join('. ')

      return h(
        'div',
        {
          className: 'dsh-skydive-annotations',
          'data-revision': typeof data.revision === 'number' ? data.revision : undefined,
          role: 'note',
          'aria-label': spoken || 'Skydive annotations',
          style: { position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' },
        },
        geometry.length
          ? h(
              'svg',
              {
                key: 'geometry',
                width,
                height,
                viewBox: `0 0 ${width} ${height}`,
                preserveAspectRatio: 'none',
                style: { position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'hidden', pointerEvents: 'none' },
              },
              geometry,
            )
          : null,
        labels,
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'dsh-skydive.locale')
        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left',
          id: 'skydive-trigger',
          order: 12,
          locale: NS,
        }, Trigger))
        ctx.slots.inject('app-cast.overlay', () => ctx.slots.register({
          name: 'app-cast.overlay',
          key: 'skydive-annotations',
        }, Annotations))
      },
    }
  },
})
