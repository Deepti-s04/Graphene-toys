import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Wix_Madefor_Display } from "next/font/google";
import "./globals.css";
// After globals.css so its colour overrides win over :root (ADR-031).
import "./christmas.css";
// Last: dark-theme roles and palettes override both (ADR-039).
import "./dark.css";

import { JsonLd } from "@/components/seo/json-ld";
import { THEME_SCRIPT } from "@/components/theme/theme-script";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, absoluteUrl, siteOrigin } from "@/lib/seo";

// Christmas colour scheme on every page (ADR-031). Set to false for the everyday colours.
const CHRISTMAS_COLORS = true;

// Fonts per graphenetoy_design_system.md → Typography.
// Display: hero headlines and section titles (`font-heading`, type-display/headline/title-lg).
const wixMadeforDisplay = Wix_Madefor_Display({
  variable: "--font-wix-madefor-display",
  subsets: ["latin"],
});

// Body + UI: descriptions, navigation, controls (`font-sans`, the default).
const instrumentSans = Instrument_Sans({
  variable: "--font-instrument-sans",
  subsets: ["latin"],
});

// No mono font (owner request, ADR-023): `font-mono` maps to Instrument Sans in globals.css.

// Site-wide defaults. Pages override title, description and canonical; anything they leave out
// (social card image, site name, locale) comes from here.
export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  title: { default: `${SITE_NAME} · ${SITE_TAGLINE}`, template: "%s" },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_IN",
    title: `${SITE_NAME} · ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    images: [{ url: "/brand/graphene-toys-logo.jpg", alt: `${SITE_NAME} logo` }],
  },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#c20500" },
    { media: "(prefers-color-scheme: dark)", color: "#15110f" },
  ],
};

// Who we are and how to search the shop: lets Google show the name, logo and a sitelinks search
// box, and lets answer engines name the store correctly.
const SITE_JSON_LD = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": absoluteUrl("/#organization"),
    name: SITE_NAME,
    url: absoluteUrl("/"),
    logo: absoluteUrl("/brand/graphene-toys-logo.jpg"),
    description: SITE_DESCRIPTION,
    areaServed: "IN",
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": absoluteUrl("/#website"),
    name: SITE_NAME,
    url: absoluteUrl("/"),
    inLanguage: "en-IN",
    publisher: { "@id": absoluteUrl("/#organization") },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: absoluteUrl("/shop?q={search_term_string}") },
      "query-input": "required name=search_term_string",
    },
  },
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the theme script sets class/style on <html> before React loads.
    <html
      lang="en"
      suppressHydrationWarning
      className={`${wixMadeforDisplay.variable} ${instrumentSans.variable} h-full antialiased${
        CHRISTMAS_COLORS ? " theme-christmas-colors" : ""
      }`}
    >
      <head>
        {/* Applies the saved light/dark choice before the first paint (no flash). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <JsonLd data={SITE_JSON_LD} />
        {children}
      </body>
    </html>
  );
}
