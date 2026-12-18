import { prisma } from '@/lib/prisma'

/** A delivery option at checkout: a zone (or town) with the areas it covers. */
export type DeliveryOption = { town: string; areas: string | null; rateKes: number }

export async function getShippingRateForTown(town: string): Promise<number> {
  const rate = await prisma.shippingRate.findUnique({ where: { town } })
  if (rate) return rate.rateKes

  return getDefaultShippingRate()
}

/** Rate for places not covered by any zone ("Other" at checkout). */
export async function getDefaultShippingRate(): Promise<number> {
  const fallback = await prisma.shippingRate.findUnique({ where: { town: 'DEFAULT' } })
  return fallback?.rateKes ?? 0
}

/** Delivery zones, cheapest first (as listed at checkout). */
export async function getDeliveryOptions(): Promise<DeliveryOption[]> {
  return prisma.shippingRate.findMany({
    where: { town: { not: 'DEFAULT' } },
    orderBy: [{ rateKes: 'asc' }, { town: 'asc' }],
    select: { town: true, areas: true, rateKes: true },
  })
}

/** Splits a zone's areas text ("Westlands, Parklands, Juja & Proximity") into area names. */
export function splitAreas(areas: string | null | undefined): string[] {
  return (areas ?? '')
    .split(/[,&\n]/)
    .map((a) => a.trim())
    .filter((a) => a.length > 0 && !/^proximity$/i.test(a))
}
