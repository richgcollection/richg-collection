import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { TrackEvent } from '@/components/analytics/TrackEvent'
import { BundleBuilder } from '@/components/storefront/bundles/BundleBuilder'
import { BundleStrip } from '@/components/storefront/bundles/BundleStrip'
import { BundlePiecesGallery } from '@/components/storefront/bundles/BundlePiecesGallery'
import { BundleFormula, BundleVisual } from '@/components/storefront/bundles/BundleVisual'
import { BUNDLES, getBundle } from '@/lib/bundles'
import { formatKes } from '@/lib/money'
import { getBundlePieces, pieceImages } from '@/lib/queries/bundles'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const bundle = getBundle((await params).slug)
  if (!bundle) return {}
  return {
    title: `${bundle.name} Set | Rich G Collection`,
    description: `${bundle.description} ${formatKes(bundle.priceKes)} instead of ${formatKes(bundle.compareAtKes)}.`,
  }
}

export default async function BundlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const bundle = getBundle(slug)
  if (!bundle) notFound()

  const pieces = await getBundlePieces()
  const others = BUNDLES.filter((b) => b.slug !== bundle.slug)
  const fallbacks = Object.fromEntries(BUNDLES.map((b) => [b.slug, pieceImages(pieces, b.slots[0].type, 3)]))

  return (
    <div className="mx-auto max-w-6xl px-6 py-16">
      <TrackEvent
        event="ViewContent"
        params={{ content_name: bundle.name, content_type: 'product_group', value: bundle.priceKes, currency: 'KES' }}
      />

      <nav className="mb-8 text-xs tracking-wide uppercase opacity-60">
        <Link href="/bundles" className="hover:opacity-70">
          The Sets
        </Link>
        <span className="mx-2">/</span>
        <span>{bundle.name}</span>
      </nav>

      <div className="grid grid-cols-1 gap-10 md:grid-cols-2 md:gap-14">
        <div className="md:sticky md:top-28 md:self-start">
          <BundleVisual
            images={bundle.images}
            fallback={fallbacks[bundle.slug]}
            sizes="(min-width: 768px) 45vw, 100vw"
            priority
          />
        </div>

        <div className="flex flex-col gap-6">
          <div className="flex flex-col items-start gap-3">
            <p className="text-xs tracking-widest uppercase opacity-60">{bundle.kicker}</p>
            <h1 className="text-2xl font-semibold tracking-wide uppercase sm:text-3xl">{bundle.name}</h1>
            <div className="flex items-center gap-3">
              <span className="text-lg">{formatKes(bundle.priceKes)}</span>
              <span className="text-sm line-through opacity-50">{formatKes(bundle.compareAtKes)}</span>
            </div>
            <p className="text-sm leading-relaxed opacity-75">{bundle.description}</p>
            <BundleFormula bundle={bundle} />
          </div>

          <BundleBuilder bundle={bundle} pieces={pieces} />

          <p className="text-xs leading-relaxed opacity-60">
            Already have pieces in your cart? The set price applies automatically whenever your cart holds a
            full set.
          </p>
        </div>
      </div>

      <BundlePiecesGallery bundle={bundle} pieces={pieces} />

      <div className="mt-24">
        <div className="mb-8 flex items-center justify-between">
          <h2 className="text-xl font-semibold tracking-tight">More Sets</h2>
          <Link href="/bundles" className="text-sm opacity-70 hover:opacity-100">
            View all
          </Link>
        </div>
        <BundleStrip bundles={others} fallbacks={fallbacks} />
      </div>
    </div>
  )
}
