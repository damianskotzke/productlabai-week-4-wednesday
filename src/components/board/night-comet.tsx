import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

/** How long one point of the tail stays visible, in milliseconds. */
const TAIL_LIFE = 900
/** The widest part of the tail, next to the head, in pixels. */
const TAIL_WIDTH = 10
const HEAD_RADIUS = 6

type TailPoint = { x: number; y: number; time: number }

function isNightMode() {
  return document.documentElement.classList.contains("night")
}

function readColor(name: string, fallback: string) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

/**
 * Night mode: the cursor is a comet. A glowing head follows the pointer and
 * leaves a tail that fades after a short time.
 * It is one canvas over the board that does not take clicks.
 */
function NightComet({ className, ...props }: React.ComponentProps<"canvas">) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const context = canvas?.getContext("2d")
    if (!canvas || !context) return

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const tail: TailPoint[] = []
    let head: { x: number; y: number } | null = null
    let frame = 0

    const resize = () => {
      const ratio = window.devicePixelRatio || 1
      canvas.width = canvas.clientWidth * ratio
      canvas.height = canvas.clientHeight * ratio
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()

    const draw = () => {
      frame = 0
      const now = performance.now()
      while (tail.length > 0 && now - tail[0].time > TAIL_LIFE) tail.shift()

      context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight)
      const headColor = readColor("--comet", "white")
      const tailColor = readColor("--comet-tail", "cyan")

      // The tail: segments that get thinner and fainter with age.
      context.lineCap = "round"
      context.shadowColor = tailColor
      context.shadowBlur = 16
      context.strokeStyle = tailColor
      for (let index = 1; index < tail.length; index++) {
        const life = 1 - (now - tail[index].time) / TAIL_LIFE
        context.globalAlpha = life * 0.8
        context.lineWidth = Math.max(TAIL_WIDTH * life, 0.5)
        context.beginPath()
        context.moveTo(tail[index - 1].x, tail[index - 1].y)
        context.lineTo(tail[index].x, tail[index].y)
        context.stroke()
      }

      // The head: a bright core with a wide halo.
      if (head) {
        context.globalAlpha = 1
        context.shadowColor = tailColor
        context.shadowBlur = 24
        context.fillStyle = headColor
        context.beginPath()
        context.arc(head.x, head.y, HEAD_RADIUS, 0, Math.PI * 2)
        context.fill()
      }
      context.globalAlpha = 1
      context.shadowBlur = 0

      if (tail.length > 0) frame = requestAnimationFrame(draw)
    }

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw)
    }

    const onPointerMove = (event: PointerEvent) => {
      if (!isNightMode()) return
      const rect = canvas.getBoundingClientRect()
      const point = { x: event.clientX - rect.left, y: event.clientY - rect.top }
      // Over a bar or a menu, the normal cursor shows. The tail still fades out.
      const overUi = (event.target as Element | null)?.closest?.("[data-board-ui]")
      head = overUi ? null : point
      if (!overUi && !reducedMotion) tail.push({ ...point, time: performance.now() })
      schedule()
    }

    const onPointerLeave = () => {
      head = null
      schedule()
    }

    window.addEventListener("pointermove", onPointerMove)
    document.documentElement.addEventListener("pointerleave", onPointerLeave)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener("pointermove", onPointerMove)
      document.documentElement.removeEventListener("pointerleave", onPointerLeave)
    }
  }, [])

  return (
    <canvas
      ref={ref}
      data-slot="night-comet"
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 z-50 hidden size-full night:block", className)}
      {...props}
    />
  )
}

export { NightComet }
