import { GoogleAnalytics } from '@/components/analytics/GoogleAnalytics'
import { MetaPixel } from '@/components/analytics/MetaPixel'
import { Footer } from '@/components/storefront/Footer'
import { Nav } from '@/components/storefront/Nav'
import { WhatsAppFloat } from '@/components/storefront/WhatsAppFloat'
import { getCartItemCount } from '@/lib/cart'

// Footer queries the database for category links, so every page under this
// layout must render at request time rather than being statically
// prerendered at build time — the build environment has no DB access (only
// the deployed runtime does), same reasoning as the homepage's featured
// products.
export const dynamic = 'force-dynamic'

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const cartCount = await getCartItemCount()

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <GoogleAnalytics />
      <MetaPixel />
      <Nav cartCount={cartCount} />
      <main className="flex-1">{children}</main>
      <Footer />
      <WhatsAppFloat />
    </div>
  )
}
