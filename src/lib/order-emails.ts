import 'server-only'
import { brandedEmailHtml, escapeHtml, isEmailConfigured, sendEmail, siteUrl } from '@/lib/email'
import type { SendEmailResult } from '@/lib/email'
import { formatKes } from '@/lib/money'
import { prisma } from '@/lib/prisma'

type ShippingAddress = {
  fullName?: string
  phone?: string
  email?: string
  line1?: string
  line2?: string
  town?: string
}

const DEFAULT_ORDER_NOTIFY_EMAIL = 'richgcollection@gmail.com'

/** Who gets the "New order" alert: ORDER_NOTIFY_EMAIL (comma-separated) overrides the default. */
function shopRecipients(): string[] {
  const configured = (process.env.ORDER_NOTIFY_EMAIL ?? '')
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean)
  return configured.length > 0 ? configured : [DEFAULT_ORDER_NOTIFY_EMAIL]
}

export type OrderEmailReport = { sentTo: string[]; errors: string[] }

/**
 * Emails the shop a "New order" alert and the customer an order confirmation.
 * Called once per order, after markOrderPaid. Never throws: a failed email must
 * not affect the payment. Failures are logged as "[order-email]" and returned.
 */
export async function sendOrderPaidEmails(
  orderId: string,
  options: { customer?: boolean } = {},
): Promise<OrderEmailReport> {
  const emailCustomer = options.customer ?? true
  const report: OrderEmailReport = { sentTo: [], errors: [] }
  if (!isEmailConfigured()) {
    const error = 'Email is not configured: RESEND_API_KEY / EMAIL_FROM are not set on the server.'
    console.error('[order-email]', error)
    report.errors.push(error)
    return report
  }

  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        orderNumber: true,
        channel: true,
        guestEmail: true,
        guestPhone: true,
        subtotalKes: true,
        shippingKes: true,
        totalKes: true,
        shippingAddress: true,
        createdAt: true,
        customer: { select: { email: true } },
        items: {
          select: { nameSnapshot: true, variantSnapshot: true, quantity: true, lineTotalKes: true },
        },
      },
    })
    if (!order) {
      report.errors.push('Order not found.')
      return report
    }

    const address = (order.shippingAddress ?? {}) as ShippingAddress
    const name = address.fullName?.trim() || 'Customer'
    const phone = address.phone || order.guestPhone || ''
    const customerEmail = order.guestEmail || address.email || order.customer?.email || ''
    const addressLines = [address.line1, address.line2, address.town].filter(Boolean) as string[]

    const itemLabel = (i: (typeof order.items)[number]) =>
      `${i.nameSnapshot}${i.variantSnapshot ? ` (${i.variantSnapshot})` : ''} × ${i.quantity}`

    const itemsHtml = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0;font-size:14px">
${order.items
  .map(
    (i) =>
      `<tr><td style="padding:6px 0;border-bottom:1px solid #eeeeee">${escapeHtml(itemLabel(i))}</td><td align="right" style="padding:6px 0;border-bottom:1px solid #eeeeee;white-space:nowrap">${formatKes(i.lineTotalKes)}</td></tr>`,
  )
  .join('\n')}
<tr><td style="padding:6px 0;color:#6b6b6b">Subtotal</td><td align="right" style="padding:6px 0;color:#6b6b6b">${formatKes(order.subtotalKes)}</td></tr>
<tr><td style="padding:6px 0;color:#6b6b6b">Delivery</td><td align="right" style="padding:6px 0;color:#6b6b6b">${formatKes(order.shippingKes)}</td></tr>
<tr><td style="padding:6px 0;font-weight:700">Total paid</td><td align="right" style="padding:6px 0;font-weight:700">${formatKes(order.totalKes)}</td></tr>
</table>`

    const itemsText = [
      ...order.items.map((i) => `- ${itemLabel(i)}: ${formatKes(i.lineTotalKes)}`),
      `Subtotal: ${formatKes(order.subtotalKes)}`,
      `Delivery: ${formatKes(order.shippingKes)}`,
      `Total paid: ${formatKes(order.totalKes)}`,
    ].join('\n')

    const deliverToHtml = `<p style="margin:0 0 4px;font-weight:600">Deliver to</p>
<p style="margin:0">${[name, phone, ...addressLines].map(escapeHtml).join('<br>')}</p>`
    const deliverToText = ['Deliver to:', name, phone, ...addressLines].filter(Boolean).join('\n')

    const sends: Array<{ to: string; result: Promise<SendEmailResult> }> = []

    // 1. Shop alert
    const adminUrl = `${siteUrl()}/admin/orders/${order.id}`
    for (const to of shopRecipients()) {
      sends.push({
        to,
        result: sendEmail({
          to,
          subject: `New order ${order.orderNumber} · ${formatKes(order.totalKes)}`,
          replyTo: customerEmail || undefined,
          html: brandedEmailHtml({
            preheader: `${name} paid ${formatKes(order.totalKes)}`,
            heading: `New order ${order.orderNumber}`,
            bodyHtml: `<p style="margin:0">${escapeHtml(name)} paid ${formatKes(order.totalKes)}${order.channel === 'WHATSAPP' ? ' via WhatsApp' : ''}.${customerEmail ? ` Email: ${escapeHtml(customerEmail)}` : ''}</p>
${itemsHtml}
${deliverToHtml}`,
            cta: { label: 'Open order', url: adminUrl },
          }),
          text: `New order ${order.orderNumber}\n\n${name} paid ${formatKes(order.totalKes)}.${customerEmail ? ` Email: ${customerEmail}` : ''}\n\n${itemsText}\n\n${deliverToText}\n\nOpen order: ${adminUrl}`,
        }),
      })
    }

    // 2. Customer confirmation
    if (emailCustomer && customerEmail) {
      const firstName = name.split(/\s+/)[0]
      sends.push({
        to: customerEmail,
        result: sendEmail({
          to: customerEmail,
          subject: `Your Rich G order ${order.orderNumber} is confirmed`,
          html: brandedEmailHtml({
            preheader: `We’ve received your payment of ${formatKes(order.totalKes)}.`,
            heading: 'Thank you for your order',
            bodyHtml: `<p style="margin:0 0 12px">Hi ${escapeHtml(firstName)},</p>
<p style="margin:0">We’ve received your payment for order <strong>${escapeHtml(order.orderNumber)}</strong> and are preparing it for delivery. We’ll let you know when it’s on the way.</p>
${itemsHtml}
${deliverToHtml}`,
            cta: { label: 'Keep shopping', url: `${siteUrl()}/shop` },
          }),
          text: `Hi ${firstName},\n\nWe’ve received your payment for order ${order.orderNumber} and are preparing it for delivery. We’ll let you know when it’s on the way.\n\n${itemsText}\n\n${deliverToText}\n\nRich G Collection`,
        }),
      })
    }

    for (const send of sends) {
      const result = await send.result
      if (result.ok) {
        report.sentTo.push(send.to)
      } else {
        console.error('[order-email]', order.orderNumber, send.to, result.error)
        report.errors.push(`${send.to}: ${result.error}`)
      }
    }
  } catch (err) {
    console.error('[order-email] error', orderId, err)
    report.errors.push(err instanceof Error ? err.message : 'Unexpected error')
  }
  return report
}
