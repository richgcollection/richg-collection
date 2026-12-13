import Image from 'next/image'
import { formatKes } from '@/lib/money'
import { PIECE_TYPES, type Bundle } from '@/lib/bundles'

type Img = { src: string; alt: string }

/**
 * A bundle's photo. Two campaign photos sit as an editorial stack (the second
 * tucked over the first's corner); one fills the frame; none falls back to a
 * fanned hand of product shots so a set of three reads as three.
 */
export function BundleVisual({
  images,
  fallback,
  sizes,
  priority,
}: {
  images: Img[]
  fallback: Img[]
  sizes: string
  priority?: boolean
}) {
  if (images.length >= 2) {
    return (
      <div className="group/visual relative aspect-[4/5] w-full">
        <div className="absolute inset-y-0 left-0 w-[80%] overflow-hidden rounded-2xl bg-black">
          <Image
            src={images[0].src}
            alt={images[0].alt}
            fill
            priority={priority}
            sizes={sizes}
            className="object-cover transition-transform duration-700 group-hover/visual:scale-105"
          />
        </div>
        <div className="absolute right-0 bottom-[8%] w-[42%] overflow-hidden rounded-2xl bg-black shadow-2xl ring-4 ring-background transition-transform duration-500 group-hover/visual:-translate-y-2">
          <div className="relative aspect-[3/4]">
            <Image src={images[1].src} alt={images[1].alt} fill sizes="(min-width: 768px) 20vw, 40vw" className="object-cover" />
          </div>
        </div>
      </div>
    )
  }

  if (images.length === 1) {
    return (
      <div className="group/visual relative aspect-[4/5] w-full overflow-hidden rounded-2xl bg-black">
        <Image
          src={images[0].src}
          alt={images[0].alt}
          fill
          priority={priority}
          sizes={sizes}
          className="object-cover transition-transform duration-700 group-hover/visual:scale-105"
        />
      </div>
    )
  }

  return <FannedStack images={fallback} />
}

/** Three product shots fanned like a hand of cards, for sets without a campaign photo. */
export function FannedStack({ images, compact }: { images: Img[]; compact?: boolean }) {
  const cards = images.length > 0 ? images.slice(0, 3) : []
  const turns = ['-rotate-[9deg] -translate-x-[42%]', 'z-10 -translate-y-[4%]', 'rotate-[9deg] translate-x-[42%]']

  return (
    <div className="group/visual relative flex aspect-[4/5] w-full items-center justify-center overflow-hidden rounded-2xl bg-black">
      <span
        aria-hidden
        className={`pointer-events-none absolute font-semibold tracking-tighter text-white/[0.06] select-none ${
          compact ? 'text-[9rem]' : 'text-[14rem]'
        }`}
      >
        ×3
      </span>
      {cards.length === 0 ? (
        <span className="relative text-sm tracking-widest text-white/50 uppercase">3 tees</span>
      ) : (
        cards.map((img, i) => (
          <div
            key={img.src}
            className={`absolute w-[42%] overflow-hidden rounded-xl bg-neutral-800 shadow-2xl ring-1 ring-white/10 transition-transform duration-500 ${
              turns[cards.length === 1 ? 1 : i]
            } ${i === 0 ? 'group-hover/visual:-translate-x-[52%]' : ''} ${i === 2 ? 'group-hover/visual:translate-x-[52%]' : ''}`}
          >
            <div className="relative aspect-[3/4]">
              <Image src={img.src} alt={img.alt} fill sizes="(min-width: 768px) 20vw, 40vw" className="object-cover" />
            </div>
          </div>
        ))
      )}
    </div>
  )
}

/** Slot labels grouped: [Collarless Shirt] + [Trousers], or [Round Neck T-Shirt ×3]. */
export function bundlePieces(bundle: Bundle): { label: string; count: number }[] {
  const groups: { type: string; label: string; count: number }[] = []
  for (const slot of bundle.slots) {
    const last = groups.at(-1)
    if (last?.type === slot.type) last.count++
    else groups.push({ type: slot.type, label: PIECE_TYPES[slot.type].label, count: 1 })
  }
  return groups
}

/** The bundle as a sum: pieces joined with "+", then "=" its price. */
export function BundleFormula({ bundle, inverted }: { bundle: Bundle; inverted?: boolean }) {
  const chip = inverted
    ? 'border-white/25 text-white'
    : 'border-black/15 dark:border-white/20'
  const op = inverted ? 'text-white/50' : 'opacity-40'

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {bundlePieces(bundle).map((piece, i) => (
        <span key={piece.label} className="contents">
          {i > 0 && <span className={`text-lg font-light ${op}`}>+</span>}
          <span className={`rounded-full border px-3 py-1.5 ${chip}`}>
            {piece.label}
            {piece.count > 1 && <span className="ml-1 font-semibold">×{piece.count}</span>}
          </span>
        </span>
      ))}
      <span className={`text-lg font-light ${op}`}>=</span>
      <span className="font-semibold">{formatKes(bundle.priceKes)}</span>
    </div>
  )
}

export function SaveTag({ amountKes, className = '' }: { amountKes: number; className?: string }) {
  return (
    <span
      className={`bundle-gold inline-block rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide uppercase ${className}`}
    >
      Save {formatKes(amountKes)}
    </span>
  )
}
