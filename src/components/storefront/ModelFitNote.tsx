import { whatsappLink } from '@/lib/contact'
import { modelFitSentence, type ModelFit } from '@/lib/model-fit'
import { WhatsAppIcon } from './WhatsAppIcon'

/** The model's height, weight and size worn, with a WhatsApp link for sizing help. */
export function ModelFitNote({ fit, productName }: { fit: ModelFit | null; productName: string }) {
  const helpHref = whatsappLink(`Hi Rich G Collection, I'd like help choosing my size for the ${productName}.`)

  return (
    <div className="rounded-2xl border border-black/10 p-4 dark:border-white/10">
      {fit && (
        <>
          <p className="mb-3 text-xs tracking-wide uppercase opacity-60">Model fit</p>
          <dl className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-black/[0.04] px-2 py-3 dark:bg-white/[0.06]">
              <dt className="text-[10px] tracking-wide uppercase opacity-60">Height</dt>
              <dd className="mt-1 text-sm font-semibold">{fit.heightFtIn}</dd>
              <dd className="text-[11px] opacity-60">{fit.heightCm} cm</dd>
            </div>
            <div className="rounded-xl bg-black/[0.04] px-2 py-3 dark:bg-white/[0.06]">
              <dt className="text-[10px] tracking-wide uppercase opacity-60">Weight</dt>
              <dd className="mt-1 text-sm font-semibold">{fit.weightKg} kg</dd>
            </div>
            <div className="rounded-xl bg-foreground px-2 py-3 text-background">
              <dt className="text-[10px] tracking-wide uppercase opacity-70">Wearing</dt>
              <dd className="mt-1 text-sm font-semibold">{fit.size}</dd>
              {fit.fitted && <dd className="text-[11px] opacity-70">fitted</dd>}
            </div>
          </dl>
          <p className="mt-3 text-sm leading-relaxed opacity-80">{modelFitSentence(fit)}</p>
        </>
      )}
      <a
        href={helpHref}
        target="_blank"
        rel="noopener noreferrer"
        className={`flex items-center gap-2 text-sm font-medium hover:opacity-70 ${fit ? 'mt-3 border-t border-black/10 pt-3 dark:border-white/10' : ''}`}
      >
        <WhatsAppIcon className="h-4 w-4 text-[#25D366]" />
        Not sure about your size? Ask us on WhatsApp
      </a>
    </div>
  )
}
