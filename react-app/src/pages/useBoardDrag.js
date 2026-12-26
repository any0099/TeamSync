import { useEffect, useRef, useState } from 'react'
import { destinations } from '../lib/transitions'

// Native drag for a mouse. A dedicated grip on touch screens leaves the card
// body free for normal page scrolling, tapping and the native status picker.
export default function useBoardDrag(team, user, visible, move) {
  const board = useRef(null)
  const drag = useRef(null)
  const [active, setActive] = useState(null)
  const [over, setOver] = useState(null)
  const targets = (task) => destinations(team, task, user.id)
  const current = active && visible.find((t) => t.id === active)
  const allowed = current ? targets(current) : []

  function reset() {
    cancelAnimationFrame(drag.current?.frame)
    drag.current = null
    setActive(null)
    setOver(null)
  }
  useEffect(() => {
    const escape = (e) => {
      if (e.key === 'Escape') reset()
    }
    window.addEventListener('keydown', escape)
    window.addEventListener('blur', reset)
    return () => {
      window.removeEventListener('keydown', escape)
      window.removeEventListener('blur', reset)
      cancelAnimationFrame(drag.current?.frame)
    }
  }, [])
  function finish(status) {
    const source = drag.current
    reset()
    if (!source) return
    const t = visible.find((item) => item.id === source.id)
    if (t && source.from === t.status && targets(t).includes(status)) move(t, status)
  }
  function hit(x, y) {
    const col = document.elementFromPoint(x, y)?.closest('[data-stage]')
    return col && board.current?.contains(col) ? Number(col.dataset.stage) : null
  }
  function scroll() {
    const d = drag.current
    if (!d?.moving) return
    const edge = 78
    const speed = Math.min(
      18,
      Math.max(
        -18,
        d.y < edge
          ? (d.y - edge) / 4
          : d.y > innerHeight - edge
            ? (d.y - innerHeight + edge) / 4
            : 0,
      ),
    )
    if (speed) window.scrollBy(0, speed)
    setOver(hit(d.x, d.y))
    d.frame = requestAnimationFrame(scroll)
  }
  function grip(t) {
    return {
      className: 'dragGrip',
      title: 'Перетащите задачу в другую колонку',
      onContextMenu: (e) => e.preventDefault(),
      onPointerDown(e) {
        if (e.pointerType === 'mouse' || !e.isPrimary || drag.current) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = {
          id: t.id,
          from: t.status,
          pointer: e.pointerId,
          x: e.clientX,
          y: e.clientY,
        }
      },
      onPointerMove(e) {
        const d = drag.current
        if (d?.pointer !== e.pointerId) return
        if (!d.moving && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return
        d.x = e.clientX
        d.y = e.clientY
        if (!d.moving) {
          d.moving = true
          setActive(t.id)
          scroll()
        }
      },
      onPointerUp(e) {
        if (drag.current?.pointer === e.pointerId)
          finish(drag.current.moving ? hit(e.clientX, e.clientY) : null)
      },
      onLostPointerCapture(e) {
        if (drag.current?.pointer === e.pointerId) reset()
      },
      onPointerCancel(e) {
        if (drag.current?.pointer === e.pointerId) reset()
      },
    }
  }
  function card(t) {
    return {
      draggable: targets(t).length > 0,
      onDragStart(e) {
        if (drag.current?.pointer != null || !targets(t).length) {
          e.preventDefault()
          return
        }
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', t.id)
        drag.current = { id: t.id, from: t.status }
        setActive(t.id)
      },
      onDragEnd: reset,
    }
  }
  function column(status) {
    const ok = allowed.includes(status)
    return {
      'data-stage': status,
      className: 'column' + (ok ? (over === status ? ' dropHere' : ' dropAllowed') : ''),
      onDragOver(e) {
        if (!drag.current) return
        e.preventDefault()
        e.dataTransfer.dropEffect = ok ? 'move' : 'none'
        setOver(status)
      },
      onDragLeave(e) {
        if (!e.currentTarget.contains(e.relatedTarget)) setOver(null)
      },
      onDrop(e) {
        e.preventDefault()
        if (drag.current && drag.current.pointer == null) finish(status)
      },
    }
  }
  return { board, grip, card, column, targets, active, over, allowed, current }
}
