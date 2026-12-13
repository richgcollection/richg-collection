'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { trackMetaPixelEvent } from '@/components/analytics/MetaPixel'
import { addBundleToCartAction } from '@/lib/actions/cart'
import type { Bundle } from '@/lib/bundles'
import { formatKes } from '@/lib/money'
import type { BundlePiece, PiecesByType } from '@/lib/queries/bundles'

type Pick = { productId: string | null; selected: Record<string, string> }

function resolveVariant(piece: BundlePiece, selected: Record<string, string>) {
  if (piece.variants.length === 0) return null
  const ids = Object.values(selected)
  if (ids.length < piece.options.length) return undefined
  return piece.variants.find((v) => ids.every((id) => v.optionValueIds.includes(id))) ?? undefined
}

/**
 * Step-by-step bundle picker: a colour, then a size, for every slot, with a
 * running receipt that shows the separate price against the bundle price.
 */
export function BundleBuilder({ bundle, pieces }: { bundle: Bundle; pieces: PiecesByType }) {
  const router = useRouter()
  const [picks, setPicks] = useState<Record<string, Pick>>(() =>
    Object.fromEntries(bundle.slots.map((s) => [s.key, { productId: null, selected: {} }])),
  )
  const [isPending, startTransition] = useTransition()
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null)

  const rows = bundle.slots.map((slot) => {
    const pick = picks[slot.key]
    const piece = (pieces[slot.type] ?? []).find((p) => p.id === pick.productId) ?? null
    const variant = piece ? resolveVariant(piece, pick.selected) : undefined
    const complete = !!piece && variant !== undefined
    const priceKes = variant ? variant.priceKes : piece ? piece.priceKes : null
    const sizeLabel = piece
      ? piece.options
          .map((o) => o.values.find((v) => v.id === pick.selected[o.id])?.value)
          .filter(Boolean)
          .join(' / ')
      : ''
    return { slot, pick, piece, variant, complete, priceKes, sizeLabel }
  })

  const allComplete = rows.every((r) => r.complete)
  const separateKes = allComplete ? rows.reduce((sum, r) => sum + (r.priceKes ?? 0), 0) : bundle.compareAtKes
  const savingsKes = Math.max(0, separateKes - bundle.priceKes)
  const doneCount = rows.filter((r) => r.complete).length

  function update(slotKey: string, next: Pick) {
    setFeedback(null)
    setPicks((prev) => ({ ...prev, [slotKey]: next }))
  }

  function addToCart() {
    setFeedback(null)
    startTransition(async () => {
      const result = await addBundleToCartAction({
        slug: bundle.slug,
        picks: rows.map((r) => ({
          slotKey: r.slot.key,
          productId: r.piece!.id,
          variantId: r.variant?.id,
        })),
      })
      if (result.success) {
        setFeedback({ ok: true, text: 'Bundle added to your cart.' })
        trackMetaPixelEvent('AddToCart', {
          content_ids: rows.map((r) => r.piece!.id),
          content_name: bundle.name,
          content_type: 'product',
          value: bundle.priceKes,
          currency: 'KES',
        })
        router.refresh()
      } else {
        setFeedback({ ok: false, text: result.error })
      }
    })
  }

  return (
    <div className="flex flex-col gap-8">
      <ol className="flex flex-col gap-8">
        {rows.map((row, index) => {
          const options = pieces[row.slot.type] ?? []
          const previous = index > 0 ? rows[index - 1] : null
          const canCopy = previous?.slot.type === row.slot.type && previous.complete && !row.complete

          return (
            <li key={row.slot.key} className="border-t border-black/10 pt-6 dark:border-white/10">
              <div className="mb-4 flex items-center gap-3">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                    row.complete ? 'bg-foreground text-background' : 'border border-black/20 dark:border-white/25'
                  }`}
                  aria-hidden
                >
                  {row.complete ? '✓' : String(index + 1).padStart(2, '0')}
                </span>
                <div className="flex-1">
                  <p className="text-sm font-medium tracking-wide uppercase">{row.slot.label}</p>
                  {row.piece && (
                    <p className="text-xs opacity-60">
                      {row.piece.colour}
                      {row.sizeLabel ? ` · ${row.sizeLabel}` : ''}
                    </p>
                  )}
                </div>
                {canCopy && previous && (
                  <button
                    type="button"
                    onClick={() => update(row.slot.key, { ...previous.pick, selected: { ...previous.pick.selected } })}
                    className="text-xs underline underline-offset-4 opacity-70 hover:opacity-100"
                  >
                    Same as above
                  </button>
                )}
              </div>

              {options.length === 0 ? (
                <p className="text-sm opacity-60">This piece is restocking — check back soon.</p>
              ) : (
                <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
                  {options.map((piece) => {
                    const selected = row.pick.productId === piece.id
                    return (
                      <button
                        key={piece.id}
                        type="button"
                        disabled={!piece.inStock}
                        onClick={() => update(row.slot.key, { productId: piece.id, selected: {} })}
                        className={`group flex w-20 shrink-0 flex-col gap-1.5 text-left disabled:cursor-not-allowed ${
                          piece.inStock ? '' : 'opacity-35'
                        }`}
                        aria-pressed={selected}
                        title={piece.name}
                      >
                        <span
                          className={`relative block aspect-[3/4] w-full overflow-hidden rounded-xl bg-black/5 ring-offset-2 ring-offset-background transition dark:bg-white/5 ${
                            selected ? 'ring-2 ring-foreground' : 'group-hover:opacity-80'
                          }`}
                        >
                          {piece.imageUrl && (
                            <Image src={piece.imageUrl} alt={piece.name} fill sizes="80px" className="object-cover" />
                          )}
                        </span>
                        <span className={`text-[11px] leading-tight ${selected ? 'font-medium' : 'opacity-70'}`}>
                          {piece.inStock ? piece.colour : `${piece.colour} · sold out`}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}

              {row.piece &&
                row.piece.options.map((option) => (
                  <div key={option.id} className="mt-4">
                    <p className="mb-2 text-xs tracking-wide uppercase opacity-60">{option.name}</p>
                    <div className="flex flex-wrap gap-2">
                      {option.values.map((value) => {
                        const candidate = { ...row.pick.selected, [option.id]: value.id }
                        const ids = Object.values(candidate)
                        const available = row.piece!.variants.some(
                          (v) => ids.every((id) => v.optionValueIds.includes(id)) && v.stockQty > 0,
                        )
                        const isSelected = row.pick.selected[option.id] === value.id
                        return (
                          <button
                            key={value.id}
                            type="button"
                            disabled={!available}
                            onClick={() => update(row.slot.key, { ...row.pick, selected: candidate })}
                            className={`rounded-full border px-4 py-2 text-sm transition-opacity ${
                              isSelected ? 'border-foreground' : 'border-black/10 dark:border-white/10'
                            } ${available ? '' : 'cursor-not-allowed opacity-30 line-through'}`}
                          >
                            {value.value}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
            </li>
          )
        })}
      </ol>

      {/* Running receipt */}
      <div className="rounded-2xl border border-black/10 p-6 dark:border-white/10">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm font-medium tracking-wide uppercase opacity-70">Your fit</p>
          <p className="text-xs opacity-50">
            {doneCount}/{rows.length} chosen
          </p>
        </div>

        <ul className="flex flex-col gap-2 font-mono text-xs">
          {rows.map((row) => (
            <li key={row.slot.key} className="flex items-baseline gap-2">
              <span className={row.complete ? '' : 'opacity-40'}>
                {row.piece ? `${row.piece.name}${row.sizeLabel ? ` (${row.sizeLabel})` : ''}` : row.slot.label}
              </span>
              <span className="flex-1 translate-y-[-3px] border-b border-dotted border-current opacity-20" />
              <span className={row.priceKes == null ? 'opacity-40' : ''}>
                {row.priceKes == null ? '—' : formatKes(row.priceKes)}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex flex-col gap-1 border-t border-dashed border-black/20 pt-4 dark:border-white/20">
          <div className="flex justify-between text-sm opacity-60">
            <span>Separately</span>
            <span className="line-through">{formatKes(separateKes)}</span>
          </div>
          <div className="flex items-end justify-between">
            <span className="text-sm font-medium">Bundle price</span>
            <span className="text-2xl font-semibold tracking-tight">{formatKes(bundle.priceKes)}</span>
          </div>
          {savingsKes > 0 && (
            <div className="mt-1 flex justify-end">
              <span className="bundle-gold rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide uppercase">
                You save {formatKes(savingsKes)}
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={!allComplete || isPending}
          onClick={addToCart}
          className="mt-6 w-full rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? 'Adding…' : allComplete ? 'Add Bundle to Cart' : 'Choose every piece to continue'}
        </button>
        {feedback && (
          <p className="mt-3 text-center text-xs opacity-80">
            {feedback.text}{' '}
            {feedback.ok && (
              <Link href="/cart" className="font-medium underline underline-offset-4">
                View cart
              </Link>
            )}
          </p>
        )}
      </div>
    </div>
  )
}
