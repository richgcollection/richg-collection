/**
 * Sends the "New order" + customer confirmation emails for the most recent
 * paid order (or the order number given), to check email delivery end to end.
 *
 * Needs DATABASE_URL, RESEND_API_KEY and EMAIL_FROM (live values) in .env.
 *
 * Usage:
 *   npx tsx scripts/send-test-order-email.ts                # last paid order, shop alert only
 *   npx tsx scripts/send-test-order-email.ts RGC-2026-ABC   # that order, shop alert only
 *   add --customer to also email the customer
 */
import 'dotenv/config'
import Module from 'node:module'

// 'server-only' is provided by Next.js at build time; outside Next it is a no-op.
const ModuleInternals = Module as unknown as { _resolveFilename: (request: string, ...rest: unknown[]) => string }
const resolve = ModuleInternals._resolveFilename
ModuleInternals._resolveFilename = (request, ...rest) =>
  request === 'server-only' ? require.resolve('node:path') : resolve(request, ...rest)

async function main() {
  const { prisma } = await import('../src/lib/prisma')
  const { sendOrderPaidEmails } = await import('../src/lib/order-emails')

  const orderNumber = process.argv.slice(2).find((a) => !a.startsWith('--'))
  const order = await prisma.order.findFirst({
    where: orderNumber ? { orderNumber } : { paymentStatus: 'PAID' },
    orderBy: { createdAt: 'desc' },
    select: { id: true, orderNumber: true, totalKes: true, createdAt: true },
  })
  if (!order) throw new Error(orderNumber ? `Order ${orderNumber} not found` : 'No paid orders found')

  console.log(`Sending emails for ${order.orderNumber} (KES ${order.totalKes}, ${order.createdAt.toISOString()})`)
  await sendOrderPaidEmails(order.id, { customer: process.argv.includes('--customer') })
  console.log('Done. Check the inbox (and spam); any failure is logged above as [order-email].')
  await prisma.$disconnect()
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
