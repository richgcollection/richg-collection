'use client'

import { useActionState, useState, useTransition } from 'react'
import {
  bulkUpdateShippingRatesAction,
  deleteShippingRateAction,
  updateShippingAreasAction,
  updateShippingRateAmountAction,
  upsertShippingRateAction,
} from '@/lib/actions/admin-shipping-rates'
import { formatKes } from '@/lib/money'

type ShippingRate = { town: string; areas: string | null; rateKes: number }

export function ShippingRateManager({ rates }: { rates: ShippingRate[] }) {
  const [state, formAction, isPending] = useActionState(upsertShippingRateAction, undefined)
  const [rows, setRows] = useState(rates)
  const [prevRates, setPrevRates] = useState(rates)
  const [search, setSearch] = useState('')
  const [deletingTown, setDeletingTown] = useState<string | null>(null)
  const [rowError, setRowError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [bulkRate, setBulkRate] = useState('')
  const [bulkMessage, setBulkMessage] = useState<string | null>(null)
  const [isBulkSaving, startBulkTransition] = useTransition()
  const [, startTransition] = useTransition()

  // Re-sync when the server re-provides rates after a revalidatePath (e.g.
  // after the "Add / Update" form below submits and the page refreshes).
  // Adjusted during render (React's recommended pattern for this), not an
  // effect, so it doesn't cause an extra post-commit render pass.
  if (rates !== prevRates) {
    setPrevRates(rates)
    setRows(rates)
  }

  const needle = search.trim().toLowerCase()
  const filtered = rows.filter(
    (r) => r.town.toLowerCase().includes(needle) || (r.areas ?? '').toLowerCase().includes(needle),
  )
  const allFilteredSelected = filtered.length > 0 && filtered.every((r) => selected.has(r.town))
  const someFilteredSelected = filtered.some((r) => selected.has(r.town))

  function toggleTown(town: string) {
    setBulkMessage(null)
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(town)) next.delete(town)
      else next.add(town)
      return next
    })
  }

  /** Header checkbox: selects (or clears) every town currently shown by the search. */
  function toggleAllFiltered() {
    setBulkMessage(null)
    setSelected((prev) => {
      const next = new Set(prev)
      if (allFilteredSelected) filtered.forEach((r) => next.delete(r.town))
      else filtered.forEach((r) => next.add(r.town))
      return next
    })
  }

  function selectAllTowns() {
    setBulkMessage(null)
    setSelected(new Set(rows.map((r) => r.town)))
  }

  function applyBulkRate() {
    const rateKes = Number(bulkRate)
    if (bulkRate.trim() === '' || !Number.isInteger(rateKes) || rateKes < 0) {
      setBulkMessage('Enter a whole-number rate of 0 or more.')
      return
    }
    const towns = [...selected]
    setRowError(null)
    setBulkMessage(null)
    startBulkTransition(async () => {
      const result = await bulkUpdateShippingRatesAction(towns, rateKes)
      if (result.success) {
        setRows((prev) => prev.map((r) => (selected.has(r.town) ? { ...r, rateKes } : r)))
        setBulkMessage(`Updated ${result.updated ?? towns.length} zones to ${formatKes(rateKes)}.`)
        setSelected(new Set())
        setBulkRate('')
      } else {
        setBulkMessage(result.error)
      }
    })
  }

  function handleDelete(town: string) {
    setRowError(null)
    setDeletingTown(town)
    startTransition(async () => {
      const result = await deleteShippingRateAction(town)
      if (result.success) {
        setRows((prev) => prev.filter((r) => r.town !== town))
      } else {
        setRowError(result.error)
      }
      setDeletingTown(null)
    })
  }

  function handleRateChange(town: string, rateKes: number) {
    setRows((prev) => prev.map((r) => (r.town === town ? { ...r, rateKes } : r)))
  }

  function handleAreasChange(town: string, areas: string) {
    setRows((prev) => prev.map((r) => (r.town === town ? { ...r, areas } : r)))
  }

  function saveAreas(town: string, areas: string) {
    startTransition(async () => {
      const result = await updateShippingAreasAction(town, areas)
      if (!result.success) setRowError(result.error)
    })
  }

  function saveRate(town: string, rateKes: number) {
    startTransition(async () => {
      const result = await updateShippingRateAmountAction(town, rateKes)
      if (!result.success) setRowError(result.error)
    })
  }

  return (
    <div className="flex flex-col gap-8">
      <form action={formAction} className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="town" className="mb-1 block text-xs font-medium tracking-wide uppercase opacity-70">
            Zone
          </label>
          <input
            id="town"
            name="town"
            required
            placeholder="e.g. Zone 6 or DEFAULT"
            className="rounded-md border border-black/10 bg-transparent px-3 py-2 text-sm dark:border-white/10"
          />
        </div>
        <div>
          <label htmlFor="rateKes" className="mb-1 block text-xs font-medium tracking-wide uppercase opacity-70">
            Rate (KES)
          </label>
          <input
            id="rateKes"
            name="rateKes"
            type="number"
            min={0}
            required
            className="w-32 rounded-md border border-black/10 bg-transparent px-3 py-2 text-sm dark:border-white/10"
          />
        </div>
        <div className="min-w-64 flex-1">
          <label htmlFor="areas" className="mb-1 block text-xs font-medium tracking-wide uppercase opacity-70">
            Areas covered (optional)
          </label>
          <input
            id="areas"
            name="areas"
            placeholder="e.g. Westlands, Parklands, Kilimani"
            className="w-full rounded-md border border-black/10 bg-transparent px-3 py-2 text-sm dark:border-white/10"
          />
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-full bg-foreground px-5 py-2 text-sm font-medium text-background disabled:opacity-50"
        >
          {isPending ? 'Saving…' : 'Add / Update'}
        </button>
      </form>
      {state?.success === false && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
      {rowError && <p className="text-sm text-red-600 dark:text-red-400">{rowError}</p>}
      <p className="-mt-4 text-xs opacity-60">
        Customers pick a zone at checkout and see its areas under the name, cheapest zone first. &quot;DEFAULT&quot;
        is the rate for &quot;Other&quot; (a place outside every zone). Separate areas with commas; the WhatsApp bot
        finds a zone when a customer types any of its areas. Click a rate or areas box to edit it, it saves when
        you click away. To change many rates at once, tick the zones and set one rate for all of them.
      </p>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${rows.length} zones or areas…`}
            className="w-full max-w-xs rounded-md border border-black/10 bg-transparent px-3 py-2 text-sm dark:border-white/10"
          />
          {selected.size < rows.length && rows.length > 0 && (
            <button type="button" onClick={selectAllTowns} className="text-sm underline-offset-4 hover:underline">
              Select all {rows.length} zones
            </button>
          )}
        </div>

        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-black/10 bg-surface px-4 py-3 text-sm dark:border-white/10">
            <span className="font-medium">
              {selected.size} {selected.size === 1 ? 'zone' : 'zones'} selected
            </span>
            <label className="flex items-center gap-2">
              <span className="opacity-70">Set rate to</span>
              <input
                type="number"
                min={0}
                value={bulkRate}
                disabled={isBulkSaving}
                onChange={(e) => setBulkRate(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') applyBulkRate()
                }}
                placeholder="KES"
                className="w-28 rounded-md border border-black/10 bg-background px-2 py-1 dark:border-white/10"
              />
            </label>
            <button
              type="button"
              disabled={isBulkSaving}
              onClick={applyBulkRate}
              className="rounded-full bg-foreground px-4 py-1.5 text-sm font-medium text-background disabled:opacity-50"
            >
              {isBulkSaving ? 'Saving…' : 'Apply'}
            </button>
            <button
              type="button"
              disabled={isBulkSaving}
              onClick={() => {
                setSelected(new Set())
                setBulkMessage(null)
              }}
              className="text-sm opacity-60 hover:opacity-100"
            >
              Clear selection
            </button>
          </div>
        )}
        {bulkMessage && <p className="text-sm opacity-80">{bulkMessage}</p>}
      </div>

      <div className="max-h-[32rem] overflow-y-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-background">
            <tr className="border-b border-black/10 text-left opacity-60 dark:border-white/10">
              <th className="w-8 py-2">
                <input
                  type="checkbox"
                  aria-label={search ? 'Select all matching zones' : 'Select all zones'}
                  checked={allFilteredSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = someFilteredSelected && !allFilteredSelected
                  }}
                  onChange={toggleAllFiltered}
                />
              </th>
              <th className="py-2">Zone</th>
              <th className="py-2">Areas covered</th>
              <th className="py-2">Rate</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {filtered.map((rate) => (
              <tr key={rate.town} className="border-b border-black/5 dark:border-white/5">
                <td className="py-2 align-top">
                  <input
                    type="checkbox"
                    aria-label={`Select ${rate.town}`}
                    checked={selected.has(rate.town)}
                    onChange={() => toggleTown(rate.town)}
                  />
                </td>
                <td className="py-2 pr-3 align-top">
                  <label className="cursor-pointer whitespace-nowrap" onClick={() => toggleTown(rate.town)}>
                    {rate.town}
                  </label>
                </td>
                <td className="py-2 pr-3 align-top">
                  {rate.town === 'DEFAULT' ? (
                    <span className="text-xs opacity-60">Anywhere not covered by a zone (&quot;Other&quot;)</span>
                  ) : (
                    <textarea
                      aria-label={`Areas covered by ${rate.town}`}
                      value={rate.areas ?? ''}
                      rows={2}
                      placeholder="Add areas, separated by commas"
                      onChange={(e) => handleAreasChange(rate.town, e.target.value)}
                      onBlur={(e) => saveAreas(rate.town, e.target.value)}
                      className="w-full min-w-56 rounded-md border border-black/10 bg-transparent px-2 py-1 text-xs dark:border-white/10"
                    />
                  )}
                </td>
                <td className="py-2 align-top">
                  <input
                    type="number"
                    min={0}
                    value={rate.rateKes}
                    onChange={(e) => handleRateChange(rate.town, Number(e.target.value))}
                    onBlur={(e) => saveRate(rate.town, Number(e.target.value))}
                    className="w-24 rounded-md border border-black/10 bg-transparent px-2 py-1 dark:border-white/10"
                  />
                  <span className="ml-2 opacity-50">{formatKes(rate.rateKes)}</span>
                </td>
                <td className="py-2 text-right align-top">
                  {rate.town !== 'DEFAULT' && (
                    <button
                      type="button"
                      disabled={deletingTown === rate.town}
                      onClick={() => handleDelete(rate.town)}
                      className="text-xs opacity-60 hover:opacity-100 disabled:opacity-30"
                    >
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="py-6 text-center opacity-60">
                  No zones match &quot;{search}&quot;.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
