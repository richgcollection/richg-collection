'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRef } from 'react'
import type { PieceSlide } from '@/lib/queries/bundles'

/** A swipeable row of product photos, with arrow buttons on larger screens. */
export function PieceSlider({ slides, label }: { slides: PieceSlide[]; label: string }) {
  const track = useRef<HTMLUListElement>(null)

  if (slides.length === 0) return null

  function scroll(direction: 1 | -1) {
    const el = track.current
    if (el) el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: 'smooth' })
  }

  const arrow =
    'hidden h-8 w-8 shrink-0 items-center justify-center rounded-full border border-black/15 hover:bg-black/5 sm:flex dark:border-white/20 dark:hover:bg-white/10'

  return (
    <div className="w-full">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-xs tracking-wide uppercase opacity-60">{label}</p>
        <div className="flex gap-2">
          <button type="button" aria-label="Previous pieces" onClick={() => scroll(-1)} className={arrow}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 6l-6 6 6 6" />
            </svg>
          </button>
          <button type="button" aria-label="Next pieces" onClick={() => scroll(1)} className={arrow}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 6l6 6-6 6" />
            </svg>
          </button>
        </div>
      </div>
      <ul
        ref={track}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((slide) => (
          <li key={slide.href} className="w-24 shrink-0 snap-start sm:w-28">
            <Link href={slide.href} className="group flex flex-col gap-1.5" title={slide.label}>
              <span className="relative block aspect-[3/4] w-full overflow-hidden rounded-xl bg-black/5 dark:bg-white/5">
                <Image
                  src={slide.src}
                  alt={slide.alt}
                  fill
                  sizes="112px"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </span>
              <span className="line-clamp-2 text-[11px] leading-tight opacity-70">{slide.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
