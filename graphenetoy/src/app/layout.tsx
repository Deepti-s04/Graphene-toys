import type { Metadata } from "next";
import { Bubblegum_Sans, Geist_Mono, Varela_Round } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

// Display face: headings, tabs, primary CTAs (UI-spec.md §2).
// TRIAL ONLY: the DEMO file is personal-use licensed and git-ignored. Swap in the
// commercially licensed Milkyway before launch.
const milkyway = localFont({
  src: "./fonts/Milkyway-DEMO.ttf",
  variable: "--font-milkyway",
  display: "swap",
  // No metric-matched Arial fallback: the demo has letters only (no digits or
  // punctuation), and those characters must fall through to Bubblegum Sans instead.
  adjustFontFallback: false,
});

// Fills the characters Milkyway DEMO lacks (? & , ' . – digits) so display text stays playful.
const bubblegum = Bubblegum_Sans({
  variable: "--font-bubblegum",
  weight: "400",
  subsets: ["latin"],
});

// Body face: copy, labels, inputs, secondary buttons.
const varela = Varela_Round({
  variable: "--font-varela",
  weight: "400",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Graphene Toys",
    template: "%s · Graphene Toys",
  },
  description: "Toys to play, build and explore — for kids aged 3 to 12.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${milkyway.variable} ${bubblegum.variable} ${varela.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
