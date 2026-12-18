'use client'

import { useActionState, useState } from 'react'
import { placeOrderAction } from '@/lib/actions/checkout'
import { formatKes } from '@/lib/money'
import type { DeliveryOption } from '@/lib/shipping'

export function CheckoutForm({
  options,
  otherRateKes,
  subtotalKes,
  prefillEmail,
}: {
  options: DeliveryOption[]
  /** Rate for places outside every zone ("Other"). */
  otherRateKes: number
  subtotalKes: number
  prefillEmail?: string | null
}) {
  const [state, formAction, isPending] = useActionState(placeOrderAction, undefined)
  const [town, setTown] = useState('')

  const deliveryKes = town === 'Other' ? otherRateKes : options.find((o) => o.town === town)?.rateKes

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state?.error && (
        <p className="rounded-md bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Full Name" name="fullName" autoComplete="name" required />
        <Field label="Phone" name="phone" type="tel" autoComplete="tel" required />
      </div>

      <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={prefillEmail ?? ''} />

      <fieldset>
        <legend className="mb-1 block text-xs font-medium tracking-wide uppercase opacity-70">Delivery Zone</legend>
        <p className="mb-2 text-xs opacity-60">Find your area in the list and pick its zone.</p>
        <div className="divide-y divide-black/10 rounded-md border border-black/10 dark:divide-white/10 dark:border-white/10">
          {[...options, { town: 'Other', areas: 'My town or area isn’t listed', rateKes: otherRateKes }].map((o) => (
            <label
              key={o.town}
              className={`flex cursor-pointer items-start gap-3 px-4 py-3 text-sm transition-colors ${
                town === o.town ? 'bg-black/5 dark:bg-white/5' : 'hover:bg-black/[0.02] dark:hover:bg-white/[0.02]'
              }`}
            >
              <input
                type="radio"
                name="town"
                value={o.town}
                required
                checked={town === o.town}
                onChange={() => setTown(o.town)}
                className="mt-1"
              />
              <span className="flex-1">
                <span className="block font-medium">{o.town}</span>
                {o.areas && <span className="mt-0.5 block text-xs leading-relaxed opacity-60">{o.areas}</span>}
              </span>
              <span className="whitespace-nowrap">{formatKes(o.rateKes)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {town === 'Other' && (
        <Field label="Your Town or Area" name="otherTown" autoComplete="address-level2" required minLength={2} />
      )}

      <Field
        label="Exact location: estate, street or landmark"
        name="line2"
        autoComplete="address-line1"
        required
        minLength={3}
      />

      {deliveryKes !== undefined && (
        <div className="flex flex-col gap-1 rounded-md border border-black/10 px-4 py-3 text-sm dark:border-white/10">
          <div className="flex justify-between">
            <span className="opacity-70">Delivery</span>
            <span>{formatKes(deliveryKes)}</span>
          </div>
          <div className="flex justify-between font-medium">
            <span>Total</span>
            <span>{formatKes(subtotalKes + deliveryKes)}</span>
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="mt-4 w-full rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending ? 'Placing Order…' : 'Place Order'}
      </button>
    </form>
  )
}

function Field({
  label,
  name,
  type = 'text',
  autoComplete,
  required,
  minLength,
  defaultValue,
}: {
  label: string
  name: string
  type?: string
  autoComplete?: string
  required?: boolean
  minLength?: number
  defaultValue?: string
}) {
  return (
    <div>
      <label htmlFor={name} className="mb-1 block text-xs font-medium tracking-wide uppercase opacity-70">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        required={required}
        minLength={minLength}
        defaultValue={defaultValue}
        className="w-full rounded-md border border-black/10 bg-transparent px-3 py-2 text-sm dark:border-white/10"
      />
    </div>
  )
}
