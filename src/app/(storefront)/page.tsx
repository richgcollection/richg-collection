import Link from 'next/link'
import { BrandStory } from '@/components/storefront/BrandStory'
import { BundleStrip } from '@/components/storefront/bundles/BundleStrip'
import { BUNDLES } from '@/lib/bundles'
import { getBundleFallbackImages } from '@/lib/queries/bundles'
import { CollectionGrid } from '@/components/storefront/CollectionGrid'
import { FeaturedSlider } from '@/components/storefront/FeaturedSlider'
import { Hero } from '@/components/storefront/Hero'
import { ProductGrid } from '@/components/storefront/ProductGrid'
import { getCollectionCategories, getFeaturedProducts, getNewArrivals } from '@/lib/queries/products'

// Render at request time rather than statically at build time — the build
// environment doesn't have database access, only the deployed runtime does.
export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const [featuredProducts, collectionCategories, recentProducts, bundleFallbacks] = await Promise.all([
    getFeaturedProducts(8),
    getCollectionCategories(),
    getNewArrivals(12),
    getBundleFallbackImages(),
  ])

  return (
    <div>
      <Hero />

      <BrandStory />

      {collectionCategories.length > 0 && (
        <div className="py-16">
          <div className="mx-auto mb-8 flex max-w-6xl items-center justify-between px-6">
            <h2 className="text-xl font-semibold tracking-tight">Shop by Collection</h2>
            <Link href="/collections" className="text-sm opacity-70 hover:opacity-100">
              View all
            </Link>
          </div>
          <div className="mx-auto max-w-6xl px-6">
            <CollectionGrid categories={collectionCategories} />
          </div>
        </div>
      )}

      <div className="py-16">
        <div className="mx-auto mb-8 flex max-w-6xl items-end justify-between gap-4 px-6">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Bundle &amp; Save</h2>
            <p className="mt-1 text-sm opacity-70">Complete outfits, priced as a set.</p>
          </div>
          <Link href="/bundles" className="shrink-0 text-sm opacity-70 hover:opacity-100">
            View all
          </Link>
        </div>
        <div className="mx-auto max-w-6xl px-6">
          <BundleStrip bundles={BUNDLES} fallbacks={bundleFallbacks} />
        </div>
      </div>

      {featuredProducts.length > 0 && (
        <div className="py-16">
          <h2 className="mx-auto mb-8 max-w-6xl px-6 text-xl font-semibold tracking-tight">Featured</h2>
          <FeaturedSlider products={featuredProducts} />
        </div>
      )}

      {recentProducts.length > 0 && (
        <div className="py-16">
          <h2 className="mx-auto mb-8 max-w-6xl px-6 text-xl font-semibold tracking-tight">New Arrivals</h2>
          <div className="mx-auto max-w-6xl px-6">
            <ProductGrid products={recentProducts} />
            <div className="mt-10 flex justify-center">
              <Link
                href="/shop"
                className="rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background hover:opacity-90"
              >
                Shop More
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
