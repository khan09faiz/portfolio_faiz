/**
 * VelocityMarquee — two bands of the stack in big outlined type that drift in
 * opposite directions and surge (and flip direction) with scroll velocity.
 *
 * Driven by Framer motion values and useAnimationFrame, so it never re-renders
 * React. Reduced motion: the bands sit still. Purely decorative (aria-hidden);
 * the same skills are listed as text in chapter 03.
 */

'use client'

import { useRef } from 'react'
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from 'framer-motion'
import { useReducedMotion } from '@/lib/hooks/useReducedMotion'

const wrap = (min: number, max: number, v: number) => {
  const range = max - min
  return ((((v - min) % range) + range) % range) + min
}

function Band({ items, baseVelocity, outlined }: { items: string[]; baseVelocity: number; outlined?: boolean }) {
  const reduced = useReducedMotion()
  const baseX = useMotionValue(0)
  const { scrollY } = useScroll()
  const velocity = useVelocity(scrollY)
  const smooth = useSpring(velocity, { damping: 50, stiffness: 400 })
  const factor = useTransform(smooth, [-1500, 0, 1500], [-5, 0, 5], { clamp: false })
  const direction = useRef(1)

  // Content is repeated 4×; wrapping at -25% makes the loop seamless.
  const x = useTransform(baseX, (v) => `${wrap(-25, 0, v)}%`)

  useAnimationFrame((_, delta) => {
    if (reduced) return
    let move = direction.current * baseVelocity * (delta / 1000)
    const f = factor.get()
    if (f < 0) direction.current = -1
    else if (f > 0) direction.current = 1
    move += direction.current * move * f
    baseX.set(baseX.get() + move)
  })

  const row = items.join('  ·  ') + '  ·  '

  return (
    <div className="flex overflow-hidden whitespace-nowrap">
      <motion.div style={{ x }} className="flex whitespace-nowrap">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`block pr-4 text-5xl font-black uppercase tracking-tight sm:text-7xl ${
              outlined ? 'marquee-outline' : 'text-sumi/90'
            }`}
          >
            {row}
          </span>
        ))}
      </motion.div>
    </div>
  )
}

export function VelocityMarquee() {
  return (
    <div aria-hidden="true" className="relative -rotate-2 select-none py-10 sm:py-14">
      <div className="border-y border-sumi/10 bg-paper-raised/60 py-3">
        <Band baseVelocity={-2.2} items={['LLMs', 'RAG', 'PyTorch', 'LoRA', 'LangChain', 'FAISS', 'pgvector', 'Agents']} />
      </div>
      <div className="-mt-px border-b border-sumi/10 bg-vermillion py-3 text-paper">
        <Band baseVelocity={1.8} outlined items={['Reinforcement Learning', 'PPO', 'Computer Vision', 'YOLO', 'FastAPI', 'PostgreSQL', 'SQL']} />
      </div>
    </div>
  )
}
