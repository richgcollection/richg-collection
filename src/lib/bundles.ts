/**
 * Bundle deals: sets of pieces sold together for less than their separate
 * prices. Product names on the site follow "<Colour> <Type>" (e.g. "Black
 * Collarless Shirt"), so each bundle slot accepts any colour of one type.
 *
 * Pricing is automatic: whenever the cart holds a full set, the bundle price
 * applies, however the pieces were added. See `applyBundles`.
 */

export type PieceType = 'collarless-shirt' | 'trousers' | 'round-neck-tshirt' | 'oversized-tshirt' | 'gym-vest' | 'gym-shorts'

export const PIECE_TYPES: Record<PieceType, { label: string; pattern: RegExp }> = {
  'collarless-shirt': { label: 'Collarless Shirt', pattern: /collarless shirt$/i },
  trousers: { label: 'Trousers', pattern: /trousers$/i },
  'round-neck-tshirt': { label: 'Round Neck T-Shirt', pattern: /round neck t-?shirt$/i },
  'oversized-tshirt': { label: 'Oversized T-Shirt', pattern: /oversized t-?shirt$/i },
  'gym-vest': { label: 'Gym Vest', pattern: /gym vest$/i },
  'gym-shorts': { label: 'Gym Shorts', pattern: /gym shorts$/i },
}

export function pieceTypeOf(productName: string): PieceType | null {
  const name = productName.trim()
  for (const [type, { pattern }] of Object.entries(PIECE_TYPES) as [PieceType, { pattern: RegExp }][]) {
    if (pattern.test(name)) return type
  }
  return null
}

/** "Black Collarless Shirt" -> "Black"; "Grey Side Adjuster Trousers" -> "Grey Side Adjuster". */
export function colourOf(productName: string, type: PieceType): string {
  const name = productName.trim()
  const match = name.match(PIECE_TYPES[type].pattern)
  const colour = match ? name.slice(0, match.index).trim() : name
  return colour || name
}

export type BundleSlot = { key: string; label: string; type: PieceType }

export type Bundle = {
  slug: string
  name: string
  /** Short mood label shown above the name. */
  kicker: string
  description: string
  priceKes: number
  /** The separate price the bundle is advertised against. */
  compareAtKes: number
  slots: BundleSlot[]
  /** Campaign photos in /public/images/bundles. Empty: the page shows the products instead. */
  images: { src: string; alt: string }[]
}

export const BUNDLES: Bundle[] = [
  {
    slug: 'signature-collection',
    name: 'Collarless Shirt + Trousers + T-Shirt',
    kicker: 'The Signature Collection',
    description:
      'The full wardrobe in one: a collarless shirt and tailored trousers for the occasion, and a round neck tee for everything after. Pick any colour of each.',
    priceKes: 13_000,
    compareAtKes: 15_500,
    slots: [
      { key: 'shirt', label: 'Collarless shirt', type: 'collarless-shirt' },
      { key: 'trousers', label: 'Trousers', type: 'trousers' },
      { key: 'tshirt', label: 'Round neck T-shirt', type: 'round-neck-tshirt' },
    ],
    images: [
      { src: '/images/bundles/signature-shirt.jpg', alt: 'White collarless shirt with black trousers' },
      { src: '/images/bundles/signature-tshirt.jpg', alt: 'Black round neck T-shirt' },
    ],
  },
  {
    slug: 'collarless-shirt-and-trousers',
    name: 'Collarless Shirt + Trousers',
    kicker: 'The Gentleman Set',
    description:
      'The clean line of a band collar over sharp, tapered trousers. Boardroom to dinner without a tie — pick any colour of each.',
    priceKes: 11_500,
    compareAtKes: 13_000,
    slots: [
      { key: 'shirt', label: 'Collarless shirt', type: 'collarless-shirt' },
      { key: 'trousers', label: 'Trousers', type: 'trousers' },
    ],
    images: [
      { src: '/images/bundles/collarless-white.jpg', alt: 'White collarless shirt with grey trousers' },
      { src: '/images/bundles/collarless-black.jpg', alt: 'All-black collarless shirt and trousers' },
    ],
  },
  {
    slug: 'round-neck-tshirt-and-trousers',
    name: 'Round Neck T-Shirt + Trousers',
    kicker: 'The Smart Casual Set',
    description:
      'A fitted round neck tee tucked into tailored trousers — the effortless uniform for the modern classic man.',
    priceKes: 8_500,
    compareAtKes: 9_500,
    slots: [
      { key: 'tshirt', label: 'Round neck T-shirt', type: 'round-neck-tshirt' },
      { key: 'trousers', label: 'Trousers', type: 'trousers' },
    ],
    images: [
      { src: '/images/bundles/roundneck-grey.jpg', alt: 'Black round neck T-shirt with grey trousers' },
      { src: '/images/bundles/roundneck-black.jpg', alt: 'All-black round neck T-shirt and trousers' },
    ],
  },
  {
    slug: '3-pack-tshirts',
    name: '3-Pack T-Shirts',
    kicker: 'The Everyday Standard',
    description: 'Three round neck tees, any colours you like. Stock the rotation and save on every one.',
    priceKes: 6_500,
    compareAtKes: 7_500,
    slots: [
      { key: 'tee-1', label: 'T-shirt one', type: 'round-neck-tshirt' },
      { key: 'tee-2', label: 'T-shirt two', type: 'round-neck-tshirt' },
      { key: 'tee-3', label: 'T-shirt three', type: 'round-neck-tshirt' },
    ],
    images: [],
  },
  {
    slug: 'gym-kit',
    name: 'Gym Kit',
    kicker: 'The Discipline Set',
    description: 'Gym vest and gym shorts, built to move. Everything you need for the session, in one set.',
    priceKes: 5_800,
    compareAtKes: 6_800,
    slots: [
      { key: 'vest', label: 'Gym vest', type: 'gym-vest' },
      { key: 'shorts', label: 'Gym shorts', type: 'gym-shorts' },
    ],
    images: [{ src: '/images/bundles/gym-kit.jpg', alt: 'Gym vests and gym shorts in black and white' }],
  },
  {
    slug: 'gym-shorts-and-oversized-tshirt',
    name: 'Gym Shorts + Oversized T-Shirt',
    kicker: 'The Discipline Set',
    description: 'A relaxed oversized tee over light gym shorts. Lift in it, leave in it.',
    priceKes: 5_700,
    compareAtKes: 6_700,
    slots: [
      { key: 'tshirt', label: 'Oversized T-shirt', type: 'oversized-tshirt' },
      { key: 'shorts', label: 'Gym shorts', type: 'gym-shorts' },
    ],
    images: [{ src: '/images/bundles/shorts-oversized.jpg', alt: 'White oversized T-shirt with black gym shorts' }],
  },
]

export function getBundle(slug: string): Bundle | null {
  return BUNDLES.find((b) => b.slug === slug) ?? null
}

export function bundleSavingsKes(bundle: Bundle): number {
  return bundle.compareAtKes - bundle.priceKes
}

// ---------------------------------------------------------------- pricing

export type PricedLine = { id: string; productName: string; unitPriceKes: number; quantity: number }

export type AppliedBundle = { slug: string; name: string; priceKes: number; savingsKes: number }

export type BundlePricing = {
  /** Bundle discount per cart line id (KES, whole line). Lines without one are absent. */
  discountByLine: Map<string, number>
  applied: AppliedBundle[]
  savingsKes: number
}

type Unit = { lineId: string; priceKes: number; type: PieceType | null; used: boolean }

/**
 * Groups the cart into bundles and works out each line's discount.
 *
 * Greedy: repeatedly forms whichever bundle saves the most right now, filling
 * each slot with the priciest unused unit of its type (the bundle price is
 * fixed, so that maximises the saving). A set only counts when it costs more
 * separately than the bundle price. Each bundle's saving is split across its
 * units in proportion to their price, so line totals stay whole shillings and
 * add up exactly.
 */
export function applyBundles(lines: PricedLine[]): BundlePricing {
  const units: Unit[] = lines.flatMap((line) =>
    Array.from({ length: line.quantity }, () => ({
      lineId: line.id,
      priceKes: line.unitPriceKes,
      type: pieceTypeOf(line.productName),
      used: false,
    })),
  )
  units.sort((a, b) => b.priceKes - a.priceKes)

  const discountByLine = new Map<string, number>()
  const applied: AppliedBundle[] = []

  for (;;) {
    let best: { bundle: Bundle; picks: Unit[]; savingsKes: number } | null = null

    for (const bundle of BUNDLES) {
      const picks: Unit[] = []
      for (const slot of bundle.slots) {
        const unit = units.find((u) => !u.used && u.type === slot.type && !picks.includes(u))
        if (!unit) break
        picks.push(unit)
      }
      if (picks.length !== bundle.slots.length) continue
      const savingsKes = picks.reduce((sum, u) => sum + u.priceKes, 0) - bundle.priceKes
      if (savingsKes > 0 && (!best || savingsKes > best.savingsKes)) best = { bundle, picks, savingsKes }
    }

    if (!best) break

    const total = best.picks.reduce((sum, u) => sum + u.priceKes, 0)
    let remaining = best.savingsKes
    best.picks.forEach((unit, i) => {
      unit.used = true
      const share =
        i === best.picks.length - 1 ? remaining : Math.round((best.savingsKes * unit.priceKes) / total)
      remaining -= share
      discountByLine.set(unit.lineId, (discountByLine.get(unit.lineId) ?? 0) + share)
    })
    applied.push({
      slug: best.bundle.slug,
      name: best.bundle.name,
      priceKes: best.bundle.priceKes,
      savingsKes: best.savingsKes,
    })
  }

  return { discountByLine, applied, savingsKes: applied.reduce((sum, b) => sum + b.savingsKes, 0) }
}
