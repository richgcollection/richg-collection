import { notFound } from 'next/navigation'
import { TrackEvent } from '@/components/analytics/TrackEvent'
import { ModelFitNote } from '@/components/storefront/ModelFitNote'
import { ProductGallery } from '@/components/storefront/ProductGallery'
import { VariantSelector } from '@/components/storefront/VariantSelector'
import { getModelFit } from '@/lib/model-fit'
import { getProductBySlug } from '@/lib/queries/products'
import { usableOptions } from '@/lib/variants'

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const product = await getProductBySlug(slug)
  if (!product) notFound()

  const displayPriceKes = product.salePriceKes ?? product.basePriceKes

  return (
    <div className="mx-auto max-w-6xl px-6 py-16">
      <TrackEvent
        event="ViewContent"
        params={{
          content_ids: [product.id],
          content_name: product.name,
          content_type: 'product',
          value: displayPriceKes,
          currency: 'KES',
        }}
      />
      <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
        <ProductGallery images={product.images} productName={product.name} />

        <div className="flex flex-col gap-6">
          <div>
            {product.categories.length > 0 && (
              <p className="text-xs tracking-wide uppercase opacity-60">
                {product.categories.map((c) => c.name).join(' · ')}
              </p>
            )}
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">{product.name}</h1>
          </div>

          <VariantSelector
            productId={product.id}
            options={usableOptions(product.options, product.variants)}
            variants={product.variants}
            basePriceKes={displayPriceKes}
            compareAtPriceKes={product.salePriceKes ? product.basePriceKes : null}
          />

          <ModelFitNote fit={getModelFit(product.slug)} productName={product.name} />

          {product.description && (
            <p className="border-t border-black/10 pt-6 text-sm opacity-80 dark:border-white/10">
              {product.description}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
