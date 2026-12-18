import Link from 'next/link'
import type { Metadata } from 'next'
import { BundleFormula, BundleVisual } from '@/components/storefront/bundles/BundleVisual'
import { BUNDLES } from '@/lib/bundles'
import { formatKes } from '@/lib/money'
import { PieceSlider } from '@/components/storefront/bundles/PieceSlider'
import { getBundleFallbackImages, getBundlePieceSlides } from '@/lib/queries/bundles'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'The Sets | Rich G Collection',
  description: 'Complete outfits for less: shirt and trouser sets, T-shirt 3-packs and gym kits.',
}

export default async function BundlesPage() {
  const [fallbacks, slides] = await Promise.all([getBundleFallbackImages(), getBundlePieceSlides()])

  return (
    <div className="mx-auto max-w-6xl px-6 py-16">
      <header className="max-w-2xl">
        <p className="text-xs tracking-widest uppercase opacity-60">The Sets</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Complete the fit. Pay less for it.</h1>
        <p className="mt-3 text-sm opacity-70">
          Pieces made to be worn together, priced as a set. Choose your colours and sizes — the set price
          applies automatically in your cart.
        </p>
      </header>

      <div className="mt-16 flex flex-col gap-24">
        {BUNDLES.map((bundle, index) => {
          const fallback = fallbacks[bundle.slug] ?? []
          const flipped = index % 2 === 1

          return (
            <section
              key={bundle.slug}
              className="grid grid-cols-1 items-center gap-10 md:grid-cols-2 md:gap-16"
              aria-labelledby={`bundle-${bundle.slug}`}
            >
              <Link href={`/bundles/${bundle.slug}`} className={flipped ? 'md:order-2' : ''}>
                <BundleVisual
                  images={bundle.images}
                  fallback={fallback}
                  sizes="(min-width: 768px) 45vw, 100vw"
                  priority={index === 0}
                />
              </Link>

              <div className="flex min-w-0 flex-col items-start gap-5">
                <p className="flex items-center gap-3 text-xs tracking-widest uppercase">
                  <span className="text-4xl font-semibold tracking-tighter tabular-nums opacity-15">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="opacity-60">{bundle.kicker}</span>
                </p>
                <h2 id={`bundle-${bundle.slug}`} className="text-2xl font-semibold tracking-wide uppercase">
                  {bundle.name}
                </h2>
                <p className="max-w-md text-sm leading-relaxed opacity-75">{bundle.description}</p>

                <BundleFormula bundle={bundle} />

                <div className="flex items-center gap-3">
                  <span className="text-sm line-through opacity-50">{formatKes(bundle.compareAtKes)}</span>
                </div>

                <PieceSlider slides={slides[bundle.slug] ?? []} label="Pieces you can choose" />

                <Link
                  href={`/bundles/${bundle.slug}`}
                  className="mt-2 rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background hover:opacity-90"
                >
                  Build Your Set
                </Link>
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
