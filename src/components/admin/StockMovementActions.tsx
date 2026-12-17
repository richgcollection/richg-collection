'use client'

import Link from 'next/link'
import { createContext, useContext, useRef, useState, useTransition } from 'react'
import { deleteStockMovementAction, updateStockMovementAction } from '@/lib/actions/admin-inventory'
import { todayInStoreTz } from '@/lib/dates'
import type { InventoryProductOption } from '@/components/admin/StockMovementForms'

export type EditableMovement = {
  id: string
  direction: 'IN' | 'OUT'
  reason: string
  quantity: number
  productId: string
  variantId: string | null
  /** `YYYY-MM-DD`, store time. */
  date: string
  unitCostKes: number | null
  unitPriceKes: number | null
  discountKes: number | null
  supplier: string | null
  counterparty: string | null
  orderId: string | null
}

const OUT_REASONS = [
  { value: 'MANUAL_SALE', label: 'Manual / In-Person Sale' },
  { value: 'ONLINE_SALE', label: 'Online Sale' },
  { value: 'INFLUENCER_SALE', label: 'Influencer Sale' },
  { value: 'DAMAGE', label: 'Damage' },
  { value: 'REWARD', label: 'Reward' },
  { value: 'INFLUENCER', label: 'Influencer Gifting' },
]

const inputClass = 'w-full rounded-md border border-black/10 bg-transparent px-3 py-2 text-sm dark:border-white/10'
const labelClass = 'flex flex-col gap-1 text-xs font-medium opacity-80'

// The product list is sent once for the whole table instead of once per row.
const ProductsContext = createContext<InventoryProductOption[]>([])

export function StockMovementActionsProvider({
  products,
  children,
}: {
  products: InventoryProductOption[]
  children: React.ReactNode
}) {
  return <ProductsContext.Provider value={products}>{children}</ProductsContext.Provider>
}

/**
 * Deletes one stock entry (Inventory history row or a customer's in-person
 * sale): stock is corrected and the Google Sheet row removed on the next sync.
 */
export function StockEntryDeleteButton({
  movementId,
  direction,
  isAdjustment = false,
  what,
}: {
  movementId: string
  direction: 'IN' | 'OUT'
  isAdjustment?: boolean
  /** How the confirm message names the entry, e.g. "sale". */
  what?: string
}) {
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleDelete() {
    const name = what ?? (direction === 'IN' ? 'stock in entry' : 'stock out entry')
    const message = isAdjustment
      ? 'Delete this automatic adjustment? Stock is corrected now, and the next sheet sync may add a new adjustment if the sheet balance still differs.'
      : `Delete this ${name}?\n\nStock is corrected straight away${direction === 'OUT' ? ' (the units go back into stock)' : ''}, and the row is removed from the Google Sheet on the next sync. This cannot be undone.`
    if (!confirm(message)) return
    setError(null)
    startTransition(async () => {
      const result = await deleteStockMovementAction(movementId)
      if (!result.success) setError(result.error)
    })
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleDelete}
        disabled={isPending}
        className="text-xs text-red-600 underline opacity-70 hover:opacity-100 disabled:opacity-30 dark:text-red-400"
      >
        {isPending ? 'Deleting…' : 'Delete'}
      </button>
      {error && <span className="max-w-56 text-right text-xs text-red-600 dark:text-red-400">{error}</span>}
    </span>
  )
}

/** Edit / Delete for one Movement History row. */
export function StockMovementActions({ movement }: { movement: EditableMovement }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  // Remounts the form on every open so it starts from the entry's saved values.
  const [opened, setOpened] = useState(0)

  if (movement.orderId) {
    return (
      <Link href={`/admin/orders/${movement.orderId}`} className="text-xs underline opacity-60 hover:opacity-100">
        View order
      </Link>
    )
  }

  const isAdjustment = movement.reason === 'ADJUSTMENT'

  return (
    <div className="flex items-start justify-end gap-3">
      {!isAdjustment && (
        <button
          type="button"
          onClick={() => {
            setOpened((n) => n + 1)
            dialogRef.current?.showModal()
          }}
          className="text-xs underline opacity-60 hover:opacity-100"
        >
          Edit
        </button>
      )}
      <StockEntryDeleteButton movementId={movement.id} direction={movement.direction} isAdjustment={isAdjustment} />
      {!isAdjustment && (
        <dialog
          ref={dialogRef}
          className="m-auto w-full max-w-md rounded-lg border border-black/10 bg-background p-0 text-foreground backdrop:bg-black/50 dark:border-white/10"
        >
          <EditForm key={opened} movement={movement} onDone={() => dialogRef.current?.close()} />
        </dialog>
      )}
    </div>
  )
}

function EditForm({ movement, onDone }: { movement: EditableMovement; onDone: () => void }) {
  const products = useContext(ProductsContext)
  const [productId, setProductId] = useState(movement.productId)
  const [variantId, setVariantId] = useState(movement.variantId ?? '')
  const [reason, setReason] = useState(movement.reason)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [today] = useState(() => todayInStoreTz())

  const variants = products.find((p) => p.id === productId)?.variants ?? []
  const isOut = movement.direction === 'OUT'
  const reasonEditable = OUT_REASONS.some((r) => r.value === movement.reason)
  const isSale = reason === 'MANUAL_SALE' || reason === 'ONLINE_SALE' || reason === 'INFLUENCER_SALE'

  function handleSubmit(formData: FormData) {
    setError(null)
    formData.set('movementId', movement.id)
    // Only send the date when it changed, so the entry keeps its exact time otherwise.
    if (formData.get('date') === movement.date) formData.delete('date')
    startTransition(async () => {
      const result = await updateStockMovementAction(formData)
      if (result.success) onDone()
      else setError(result.error)
    })
  }

  return (
    <form action={handleSubmit} className="flex flex-col gap-4 p-5">
      <div>
        <h2 className="text-base font-semibold">Edit {isOut ? 'stock out' : 'stock in'} entry</h2>
        <p className="mt-1 text-xs opacity-60">
          Stock counts are corrected straight away. The Google Sheet row is updated on the next sync (within 10
          minutes).
        </p>
      </div>

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <label className={labelClass}>
        Date
        <input type="date" name="date" defaultValue={movement.date} max={today} required className={inputClass} />
      </label>

      <label className={labelClass}>
        Product
        <select
          name="productId"
          value={productId}
          onChange={(e) => {
            setProductId(e.target.value)
            setVariantId('')
          }}
          required
          className={inputClass}
        >
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>

      {variants.length > 0 && (
        <label className={labelClass}>
          Size / variant
          <select
            name="variantId"
            value={variantId}
            onChange={(e) => setVariantId(e.target.value)}
            required
            className={inputClass}
          >
            <option value="" disabled>
              Select…
            </option>
            {variants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="grid grid-cols-2 gap-3">
        <label className={labelClass}>
          Quantity
          <input
            type="number"
            name="quantity"
            min={1}
            step={1}
            defaultValue={movement.quantity}
            required
            className={inputClass}
          />
        </label>

        {!isOut && (
          <label className={labelClass}>
            Cost per unit (KES)
            <input
              type="number"
              name="unitCostKes"
              min={0}
              step={1}
              defaultValue={movement.unitCostKes ?? ''}
              className={inputClass}
            />
          </label>
        )}

        {isOut && isSale && (
          <label className={labelClass}>
            Price per unit (KES)
            <input
              type="number"
              name="unitPriceKes"
              min={0}
              step={1}
              defaultValue={movement.unitPriceKes ?? ''}
              className={inputClass}
            />
          </label>
        )}
      </div>

      {isOut && (
        <label className={labelClass}>
          Type
          {reasonEditable ? (
            <select name="reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass}>
              {OUT_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          ) : (
            <span className="py-2 text-sm font-normal opacity-70">Online sale (from the sheet)</span>
          )}
        </label>
      )}

      {isOut && isSale && (movement.discountKes ?? 0) > 0 && (
        <p className="text-xs opacity-60">
          Discount on this line: KES {movement.discountKes}. Change it from the Discount column.
        </p>
      )}

      {isOut ? (
        <label className={labelClass}>
          Customer / party
          <input type="text" name="counterparty" defaultValue={movement.counterparty ?? ''} className={inputClass} />
        </label>
      ) : (
        <label className={labelClass}>
          Supplier
          <input type="text" name="supplier" defaultValue={movement.supplier ?? ''} className={inputClass} />
        </label>
      )}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-full bg-foreground px-5 py-2 text-sm font-medium text-background disabled:opacity-50"
        >
          {isPending ? 'Saving…' : 'Save changes'}
        </button>
        <button
          type="button"
          onClick={onDone}
          className="rounded-full border border-black/10 px-5 py-2 text-sm dark:border-white/10"
        >
          Cancel
        </button>
      </div>
    </form>
  )
}
