import Link from 'next/link'
import { BundleStrip } from '@/components/storefront/bundles/BundleStrip'
import { CollectionGrid } from '@/components/storefront/CollectionGrid'
import { BUNDLES } from '@/lib/bundles'
import { getBundleFallbackImages } from '@/lib/queries/bundles'
import { getCollectionCategories } from '@/lib/queries/products'

export const dynamic = 'force-dynamic'

export default async function CollectionsPage() {
  const [categories, bundleFallbacks] = await Promise.all([getCollectionCategories(), getBundleFallbackImages()])

  return (
    <div className="mx-auto max-w-6xl px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Collections</h1>
      <p className="mt-2 max-w-xl text-sm opacity-70">Browse every category in the Rich G Collection lineup.</p>

      <section className="mt-10">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">The Sets</h2>
            <p className="mt-1 text-sm opacity-70">Complete outfits, priced as a set.</p>
          </div>
          <Link href="/bundles" className="shrink-0 text-sm opacity-70 hover:opacity-100">
            View all
          </Link>
        </div>
        <BundleStrip bundles={BUNDLES} fallbacks={bundleFallbacks} />
      </section>

      <h2 className="mt-16 text-xl font-semibold tracking-tight">Categories</h2>

      {categories.length === 0 ? (
        <p className="mt-16 text-center text-sm opacity-60">No collections found.</p>
      ) : (
        <div className="mt-10">
          <CollectionGrid categories={categories} />
        </div>
      )}
    </div>
  )
}
