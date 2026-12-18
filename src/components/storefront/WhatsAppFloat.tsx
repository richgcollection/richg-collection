import { whatsappLink } from '@/lib/contact'
import { WhatsAppIcon } from './WhatsAppIcon'

/** Floating WhatsApp button, bottom-right on every storefront page. */
export function WhatsAppFloat() {
  return (
    <a
      href={whatsappLink("Hi Rich G Collection, I'd like to ask about ")}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      title="Chat with us on WhatsApp"
      className="fixed right-4 bottom-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg shadow-black/25 transition-transform hover:scale-105 sm:right-6 sm:bottom-6"
    >
      <WhatsAppIcon className="h-7 w-7" />
    </a>
  )
}
