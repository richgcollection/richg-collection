import Script from 'next/script'

// GA4 measurement ID. Override with NEXT_PUBLIC_GA_MEASUREMENT_ID; set it to an
// empty string to turn Google Analytics off.
const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? 'G-WSYHVQ9GG6'

/**
 * Google Analytics 4 (gtag.js). Page views on client-side route changes are
 * picked up by GA4's enhanced measurement (browser history events), so no
 * manual tracker is needed here.
 */
export function GoogleAnalytics() {
  if (!GA_ID) return null

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${GA_ID}');
        `}
      </Script>
    </>
  )
}
