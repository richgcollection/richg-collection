'use client'

import { useState, useTransition } from 'react'
import { resendOrderEmailsAction } from '@/lib/actions/admin-orders'
import type { OrderEmailReport } from '@/lib/order-emails'

/** Sends the order emails again and shows who they reached, or the exact error. */
export function OrderEmailButton({ orderId, customerEmail }: { orderId: string; customerEmail: string | null }) {
  const [includeCustomer, setIncludeCustomer] = useState(false)
  const [report, setReport] = useState<OrderEmailReport | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleSend() {
    setReport(null)
    startTransition(async () => {
      try {
        setReport(await resendOrderEmailsAction(orderId, includeCustomer))
      } catch {
        setReport({ sentTo: [], errors: ['Could not reach the server. Try again.'] })
      }
    })
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-black/10 p-4 dark:border-white/10">
      <span className="text-xs font-medium tracking-wide uppercase opacity-70">Order emails</span>
      {customerEmail && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={includeCustomer}
            disabled={isPending}
            onChange={(e) => setIncludeCustomer(e.target.checked)}
          />
          Also email the customer ({customerEmail})
        </label>
      )}
      <button
        type="button"
        disabled={isPending}
        onClick={handleSend}
        className="w-fit rounded-full border border-black/10 px-5 py-2 text-sm font-medium disabled:opacity-50 dark:border-white/10"
      >
        {isPending ? 'Sending…' : 'Send order emails'}
      </button>
      {report && report.sentTo.length > 0 && (
        <p className="text-sm text-emerald-600 dark:text-emerald-400">Sent to {report.sentTo.join(', ')}.</p>
      )}
      {report?.errors.map((error) => (
        <p key={error} className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      ))}
    </div>
  )
}
