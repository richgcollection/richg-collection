import Image from 'next/image'
import Link from 'next/link'
import { PIECE_TYPES, type Bundle, type PieceType } from '@/lib/bundles'
import { formatKes } from '@/lib/money'
import type { PiecesByType } from '@/lib/queries/bundles'

/**
 * Product shots of every single piece a set can be built from, grouped by
 * piece type, so shoppers see each item on its own and not only on the model.
 */
export function BundlePiecesGallery({ bundle, pieces }: { bundle: Bundle; pieces: PiecesByType }) {
  const types = [...new Set(bundle.slots.map((s) => s.type))] as PieceType[]
  const groups = types
    .map((type) => ({ type, label: PIECE_TYPES[type].label, items: (pieces[type] ?? []).filter((p) => p.imageUrl) }))
    .filter((g) => g.items.length > 0)

  if (groups.length === 0) return null

  return (
    <section className="mt-24">
      <h2 className="text-xl font-semibold tracking-tight">What&apos;s in the set</h2>
      <p className="mt-1 text-sm opacity-70">Every piece you can choose for this set, shown on its own.</p>

      <div className="mt-8 flex flex-col gap-12">
        {groups.map((group) => (
          <div key={group.type}>
            <p className="mb-4 text-sm font-medium tracking-wide uppercase">
              {group.label}
              <span className="ml-2 font-normal normal-case opacity-50">
                {group.items.length} {group.items.length === 1 ? 'colour' : 'colours'}
              </span>
            </p>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {group.items.map((piece) => (
                <li key={piece.id}>
                  <Link href={`/product/${piece.slug}`} className="group flex flex-col gap-2">
                    <span className="relative block aspect-[3/4] w-full overflow-hidden rounded-xl bg-black/5 dark:bg-white/5">
                      <Image
                        src={piece.imageUrl!}
                        alt={piece.name}
                        fill
                        sizes="(min-width: 1024px) 18vw, (min-width: 768px) 22vw, (min-width: 640px) 30vw, 45vw"
                        className={`object-cover transition-transform duration-500 group-hover:scale-105 ${
                          piece.inStock ? '' : 'opacity-40'
                        }`}
                      />
                      {!piece.inStock && (
                        <span className="absolute top-2 left-2 rounded-full bg-background px-2 py-0.5 text-[10px] font-medium tracking-wide uppercase">
                          Sold out
                        </span>
                      )}
                    </span>
                    <span className="text-sm leading-tight">{piece.colour}</span>
                    <span className="-mt-1 text-xs opacity-60">{formatKes(piece.priceKes)} on its own</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
