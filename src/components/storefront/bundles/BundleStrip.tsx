import Image from 'next/image'
import Link from 'next/link'
import { bundleSavingsKes, type Bundle } from '@/lib/bundles'
import { formatKes } from '@/lib/money'
import { bundlePieces, FannedStack, SaveTag } from './BundleVisual'

type Img = { src: string; alt: string }

/** A row of bundle cards: swipeable on phones, five across on desktop. */
export function BundleStrip({ bundles, fallbacks }: { bundles: Bundle[]; fallbacks: Record<string, Img[]> }) {
  return (
    <div
      className={`-mx-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-2 [scrollbar-width:none] lg:mx-0 lg:grid lg:overflow-visible lg:px-0 ${
        bundles.length >= 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
      }`}
    >
      {bundles.map((bundle) => (
        <BundleCard key={bundle.slug} bundle={bundle} fallback={fallbacks[bundle.slug] ?? []} />
      ))}
    </div>
  )
}

function BundleCard({ bundle, fallback }: { bundle: Bundle; fallback: Img[] }) {
  const cover = bundle.images[0]

  return (
    <Link
      href={`/bundles/${bundle.slug}`}
      className="group relative isolate flex aspect-[3/4] w-[68%] shrink-0 snap-start items-end overflow-hidden rounded-2xl bg-black sm:w-[40%] lg:w-auto"
    >
      {cover ? (
        <Image
          src={cover.src}
          alt={cover.alt}
          fill
          sizes="(min-width: 1024px) 20vw, (min-width: 640px) 40vw, 68vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <div className="absolute inset-0 [&>div]:aspect-auto [&>div]:h-full [&>div]:rounded-none">
          <FannedStack images={fallback} compact />
        </div>
      )}

      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
      <SaveTag amountKes={bundleSavingsKes(bundle)} className="absolute top-3 left-3" />

      <div className="relative flex w-full flex-col gap-1 p-4">
        <span className="text-[10px] tracking-widest text-white/60 uppercase">
          {bundlePieces(bundle)
            .map((p) => (p.count > 1 ? `${p.count} pieces` : p.label))
            .join(' + ')}
        </span>
        <h3 className="text-sm font-semibold tracking-wide text-white uppercase">{bundle.name}</h3>
        <div className="flex items-center gap-2 text-sm text-white/90">
          <span>{formatKes(bundle.priceKes)}</span>
          <span className="text-white/50 line-through">{formatKes(bundle.compareAtKes)}</span>
        </div>
      </div>
    </Link>
  )
}
