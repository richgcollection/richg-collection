import Link from 'next/link'
import { CartEmailCapture } from '@/components/storefront/CartEmailCapture'
import { CartLineItem } from '@/components/storefront/CartLineItem'
import { getCart } from '@/lib/cart'
import { formatKes } from '@/lib/money'

export const dynamic = 'force-dynamic'

export default async function CartPage() {
  const cart = await getCart()

  if (cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-24 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">Cart</h1>
        <p className="mt-4 opacity-70">Your cart is empty.</p>
        <Link
          href="/shop"
          className="mt-6 inline-block rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background hover:opacity-90"
        >
          Continue Shopping
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Cart</h1>

      <div className="mt-8 flex flex-col divide-y divide-black/10 dark:divide-white/10">
        {cart.items.map((item) => (
          <CartLineItem key={item.id} item={item} />
        ))}
      </div>

      {cart.bundles.length > 0 && (
        <div className="mt-6 flex flex-col gap-2 rounded-2xl border border-black/10 p-4 dark:border-white/10">
          {cart.bundles.map((b, i) => (
            <div key={`${b.slug}-${i}`} className="flex items-center justify-between gap-4 text-sm">
              <span>
                <span className="text-xs tracking-wide uppercase opacity-60">Bundle applied · </span>
                <Link href={`/bundles/${b.slug}`} className="font-medium hover:opacity-70">
                  {b.name}
                </Link>
              </span>
              <span className="bundle-gold shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide uppercase">
                −{formatKes(b.savingsKes)}
              </span>
            </div>
          ))}
        </div>
      )}

      {cart.bundles.length === 0 && (
        <p className="mt-6 text-sm opacity-70">
          Pair your pieces and save —{' '}
          <Link href="/bundles" className="font-medium underline underline-offset-4">
            see bundle deals
          </Link>
          .
        </p>
      )}

      <div className="mt-8 flex items-center justify-between border-t border-black/10 pt-6 dark:border-white/10">
        <span className="text-lg font-medium">Subtotal</span>
        <span className="text-lg font-medium">{formatKes(cart.subtotalKes)}</span>
      </div>
      <p className="mt-1 text-sm opacity-60">Shipping calculated at checkout.</p>

      <CartEmailCapture initialEmail={cart.email} />

      <Link
        href="/checkout"
        className="mt-6 block w-full rounded-full bg-foreground px-6 py-3 text-center text-sm font-medium text-background hover:opacity-90"
      >
        Proceed to Checkout
      </Link>
    </div>
  )
}
