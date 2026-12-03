import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'About | Rich G Collection',
  description:
    'RICHG is a premium lifestyle and clothing brand for men committed to becoming better physically, mentally and professionally.',
}

const MINDSET_STEPS = ['Decide', 'Commit', 'Execute', 'Learn', 'Improve']

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-20 sm:py-28">
      <section className="grid grid-cols-1 items-center gap-10 md:grid-cols-2 md:gap-16">
        <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl bg-surface">
          <Image
            src="/images/about.jpg"
            alt="A man in a black RICHG T-shirt standing with his arms crossed"
            fill
            priority
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover"
          />
        </div>

        <div>
          <span className="text-xs font-medium tracking-[0.2em] uppercase opacity-60">About RichG</span>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">
            More Than Clothing. A Standard to Live By.
          </h1>
          <div className="mt-6 flex flex-col gap-4 text-base leading-relaxed opacity-80 sm:text-lg">
            <p>
              RICHG is a premium lifestyle and clothing brand for men committed to becoming better physically,
              mentally and professionally.
            </p>
            <p>
              Born from a lifestyle of fitness, ambition and self-improvement, we create clothing designed to move
              with the modern man from training and work to business and everyday life.
            </p>
            <p>
              But RICHG represents more than what you wear. It stands for discipline, ambition, resilience,
              confidence and continuous growth.
            </p>
            <p>Our clothing is a symbol of that mindset and the community of men who choose to live by it.</p>
          </div>
          <p className="mt-8 text-lg font-semibold tracking-tight sm:text-xl">
            Look Good. Feel Good. Live by a Higher Standard.
          </p>
        </div>
      </section>

      <section className="mt-24 border-t border-black/10 pt-16 sm:mt-32 sm:pt-24 dark:border-white/10">
        <div className="mx-auto max-w-3xl">
          <span className="text-xs font-medium tracking-[0.2em] uppercase opacity-60">The RichG Mindset</span>
          <h2 className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-3xl font-semibold tracking-tight sm:text-4xl">
            {MINDSET_STEPS.map((step) => (
              <span key={step}>{step}.</span>
            ))}
          </h2>
          <div className="mt-8 flex flex-col gap-4 text-base leading-relaxed opacity-80 sm:text-lg">
            <p>The RICHG Mindset is about continuously becoming better.</p>
            <p>
              You may not have everything figured out. You will face setbacks, make mistakes and have moments when
              motivation disappears but you keep moving.
            </p>
            <p>
              Take care of your body. Develop your mind. Pursue your ambitions. Learn from your mistakes and hold
              yourself to a higher standard.
            </p>
          </div>
          <p className="mt-8 text-lg font-semibold tracking-tight sm:text-xl">
            It&rsquo;s not about perfection. It&rsquo;s about progression&nbsp;&mdash; choosing to raise your standard, again
            and again.
          </p>
          <Link
            href="/shop"
            className="mt-10 inline-block rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background hover:opacity-90"
          >
            Shop the collection
          </Link>
        </div>
      </section>
    </div>
  )
}
