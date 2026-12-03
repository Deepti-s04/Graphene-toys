# Graphene Toys — UI Spec

The design decisions behind the storefront UI. The first entries cover the **Log In** and
**Sign Up** screens; later screens should reuse these tokens and rules rather than
introduce new ones.

- **Source design:** Google Stitch preview `71593969158959195`, node
  `node_12693544107697918081` (Log In and Sign Up states of one auth card).
- **Brand asset:** client-supplied logo, `public/brand/logo.png` (1024×1024 PNG).
- **Fonts:** Milkyway (display) + Varela Round (body). The client chose these.
  Milkyway is currently the **DEMO file, for trial only**. See §2.
- **Workflow:** ui-taste skill (`.agents/skills/ui-taste`). The supplied Stitch design is the
  approved target, so no new concept image was generated. It was rebuilt 1:1 at 1440 px
  wide and checked against the source in the browser (§9).

---

## 1. Audience and intent

- **Who signs in:** parents and guardians, not children. The copy says so ("Parent Email
  Address", "Parent / Guardian Name", "Parent-managed & kid-safe").
- **Tone:** playful and warm, but still trustworthy. The display font, the cream ground,
  logo-coloured accents and toy icons make it feel like a toy shop. The body text stays
  calm, the contrast is high and the controls are ones people already know, so a parent
  feels safe entering an email and password.
- **Primary task:** get back in (Log In), or create an account in under a minute (Sign Up).

## 2. Typography

> **Trial font: replace before launch.** The display face is *Milkyway DEMO* (Ragam Kata
> Studio), loaded from `src/app/fonts/Milkyway-DEMO.ttf` via `next/font/local`.
> - **Licence:** the demo's readme allows personal use only and forbids commercial use;
>   unlicensed commercial use is charged at 100× the standard licence. The file is
>   **git-ignored** so it can't be committed or deployed. The client must buy the
>   commercial licence (ragamkatastudio.com/milkyway) before launch. The licensed file
>   then replaces the demo at the same path (and comes out of `.gitignore`).
> - **Character set:** the demo has only A–Z, a–z and space (56 glyphs). No digits and
>   no punctuation (`? & , ' . – ·`). Those characters fall through to **Bubblegum Sans**
>   (`--font-heading` stack: Milkyway → Bubblegum Sans → Varela Round). Bubblegum
>   Sans is lighter than Milkyway, so marks like the `,` `&` `?` in the page title look
>   thinner than the letters around them. The licensed full font should fix this. Check
>   it, then drop Bubblegum Sans from the stack.
> - `adjustFontFallback: false` stops Next.js from inserting a metric-matched Arial
>   fallback ahead of Bubblegum Sans; otherwise the missing characters would render in
>   Arial.
> - A fresh clone has no font file, so `next build` fails there until the licensed file
>   is added. That is deliberate: it stops a deploy that silently has no display font.

| Role | Font | Size (desktop / mobile) | Notes |
| --- | --- | --- | --- |
| Page title (`h1`) | Milkyway | 36 / 30 px, lh 1.1 | `text-balance`, tracking −0.01em |
| Wordmark | Milkyway | 20 px | Next to the logo in the header |
| Tabs (Log In / Sign Up) | Milkyway | 16 px | |
| Primary CTA | Milkyway | 16 px | |
| Intro copy | Varela Round | 14 px, lh 21 px | 80% foreground |
| Field labels / legend | Varela Round | 14 px, semibold | |
| Inputs | Varela Round | 16 px mobile / 14 px ≥ sm | 16 px below `sm` stops iOS zoom on focus |
| Secondary buttons | Varela Round | 15 px | Google / Phone |
| Small print | Varela Round | 12.5 px | Promo strip, divider label, footer note, "Forgot password?" |
| Inline errors | Varela Round | 13 px | |

- Milkyway loads through `next/font/local`, and Varela Round and Bubblegum Sans (the
  fallback for missing characters) through `next/font/google`, all in `src/app/layout.tsx`.
  They are exposed as `--font-milkyway` / `--font-bubblegum` / `--font-varela` and mapped to
  Tailwind's `font-heading` / `font-sans`.
  Varela Round is now the site-wide default sans (it replaces Geist; Geist Mono stays for
  code).
- **Rule:** the display face (Milkyway) only for display moments: headings, wordmark, tabs and filled
  CTAs. It is never used for body text, labels or inputs, because long runs of it are
  hard to read.
- Varela Round has a single weight (400). "Semibold" labels use the browser's synthetic
  bold, the same as the Stitch render.
- The type sizes were taken from the Stitch render by comparing text widths at 1440 px.
  A first pass at 15–19 px was too large; it was corrected to the scale above so line
  breaks match the source (the intro wraps after "kids'").
- The scale was kept when switching from Bubblegum Sans to Milkyway. Milkyway is heavier
  and about 10% wider, but the 36 px title still fits on one line at 1440 px and wraps to
  two at 390 px; the tabs and CTAs fit with room to spare.

## 3. Colour

Hex values were sampled from the Stitch render pixels, not guessed. All are tokens in
`src/app/globals.css` (`:root`) and available as Tailwind utilities.

| Token | Hex | Use |
| --- | --- | --- |
| `--brand-blue` / `--primary` | `#005EA8` | Promo strip, active tab, Log In CTA, links, focus ring, checkbox |
| `--brand-blue-deep` | `#0137B0` | Selected "Play Buddy" chip border only |
| `--brand-red` | `#D9231B` | Sign Up CTA (new-account moment), Google glyph |
| `--brand-yellow` | `#FBC02D` | Logo colour; Ages 3–5 chip tint (derived) |
| `--brand-green` | `#34A853` | Logo colour; Ages 6–8 chip tint, success messages |
| `--foreground` | `#0A2540` | All text (navy, not black) |
| `--muted-foreground` | `#5B6474` | Placeholder, divider label |
| `--background` | `#FEFBF4` | Page ground (warm cream) |
| `--cream` / `--muted` | `#FDF3DF` | Inputs, selected chip, hover fills |
| `--cream-strong` | `#FBF3DE` | Card header band, tab track, secondary buttons |
| `--header` | `#FAF7FE` | Site header bar (faint lavender, as in Stitch) |
| `--border` / `--input` | `#E6D7BC` | Every border and divider: one warm-beige family |
| `--card` | `#FFFFFF` | Card body, unselected chips |
| `--destructive` | `#C21D16` | Error text and borders (a darker shade of brand red, to pass AA on white) |
| `--blush` | `#FBE9E7` | Error message background |

Rules:

- **One interaction accent: blue.** Links, focus, the active tab and the returning-user
  CTA are all `#005EA8`.
- **Red appears in one place: the "Create Play Club Account" CTA.** This follows Stitch,
  and it ties the sign-up moment to the red "Graphene / Toys" lettering in the logo. It
  is a deliberate brand exception to the one-accent rule, not a second interaction colour.
- **One grey family: warm.** All neutrals lean cream or beige. There are no cool greys.
- Logo yellow and green appear only as soft chip tints, so the page echoes the logo's
  primary-colour play without turning into a rainbow.
- **Contrast:** navy on cream ≈ 15:1; white on `#005EA8` ≈ 6.6:1; white on `#D9231B` ≈ 5.0:1
  (with ≥ 16 px display text); placeholder `#5B6474` on `#FDF3DF` ≈ 5.4:1; error `#C21D16`
  on white ≈ 6.0:1 (≈ 5.2:1 on the blush error fill).

## 4. Layout and spacing

All values are measured from the Stitch render at 1440 px.

| Element | Value |
| --- | --- |
| Promo strip | ~32 px tall, centred 12.5 px white text on brand blue |
| Header | 76 px tall, inner width 960 px, 1 px bottom border; logo 44 px circle with a 2 px beige ring |
| "Back to Toy Store" | 40 px pill, cream fill, beige border; reads "Store" below `sm` |
| Card | max-width 670 px, radius 28 px, 2 px beige border, soft navy shadow `0 8 24 −12 /12%` |
| Card area | centred vertically in the remaining viewport; 88 px vertical padding on desktop, 48 px on mobile |
| Card header band | `pt-8 pb-7`, 24 px side padding (20 px mobile); cream-strong fill, 2 px bottom border |
| Card body | 24 px padding (20 px side padding on mobile) |
| Tab track | pill, 6 px inset; tabs 44 px tall |
| Field rhythm | label → input 8 px; field → field 16 px |
| Input | 46 px tall, radius 16 px, 16 px horizontal padding |
| Primary CTA | 50 px pill, full width |
| Divider row | 20 px above, 12 px gap around the label |
| Secondary buttons | 42 px pills, 2 columns, 12 px gap |
| Footer note | 16 px above, 1 px top border, 16 px padding |
| Sign Up name/email | 2 columns, 12 px gap, at ≥ `sm`; stacked below |
| Play Buddy chips | 3 columns, 8 px gap, ≥ 52 px tall, radius 16 px; icon above label on mobile, beside it at ≥ `sm` |

**Shape lock:** pills for all actions (tabs, CTAs, secondary buttons, header button);
16 px radius for inputs, chips and inline panels; 28 px for the card; circles for the logo,
avatars and the checkbox.

## 5. Structure and navigation

- Route group `src/app/(auth)/` (RFC Appendix A) with a shared `layout.tsx` (promo strip,
  header, centred main).
- `/login` and `/signup` are **separate routes**. The Log In / Sign Up switch is real
  navigation (`<Link replace aria-current="page">`), not local tab state, so either
  screen can be linked to directly (e.g. "Sign up" from checkout). `replace` stops
  toggling between them from piling up back-button history.
- Shared card: `src/components/auth/auth-card.tsx` (server component). Forms are client
  components: `login-form.tsx`, `signup-form.tsx`, `quick-sign-in.tsx`. The primitives
  (`Field`, `PrimaryCta`, `FormStatus`) live in `fields.tsx`.
- On successful sign-in the page uses `router.replace("/")`. Sign-in is a one-way door, so
  pressing back must not return to the login form.

## 6. Behaviour and wiring (Better Auth, ADR-009)

| Control | Wiring |
| --- | --- |
| Log In | `signIn.email({ email, password, rememberMe })` |
| "Keep me signed in" | `rememberMe`, checked by default as in Stitch |
| Forgot password? | Inline: validates the email field, then `authClient.requestPasswordReset({ email, redirectTo: "/reset-password" })`. The reply never says whether an account exists. |
| Create Play Club Account | `signUp.email({ name, email, password, callbackURL: "/" })` → success message asking the parent to verify their email (`requireEmailVerification` is on) |
| Google | `signIn.social({ provider: "google" })`; shows an inline error if Google isn't configured |
| **Phone** (replaces Stitch's "Apple") | Inline panel: +91 mobile → `phoneNumber.sendOtp` → 6-digit code (`one-time-code` autocomplete) → `phoneNumber.verify` |

**Why Phone instead of Apple:** Apple isn't a configured provider. Phone OTP is (ADR-009),
and it is the lowest-friction sign-in for Indian parents on mobile. The button keeps
Stitch's slot, size and device icon.

## 7. States

- **Pending:** CTA shows a spinner and "Logging in…" / "Creating account…", with
  `aria-busy`. Button presses scale to 0.98 over 150 ms ease-out; no other motion.
- **Field error:** red border plus a message with an icon, linked to the input via
  `aria-describedby` and `aria-invalid`. The message is never colour alone.
- **Form error / success:** inline `FormStatus` (`role="alert"` / `role="status"`). The
  copy names the problem and how to fix it, e.g. "That email and password don't match.
  Check them and try again."
- **Focus:** visible 3 px blue ring on every control, including the hidden radio chips
  (`has-focus-visible`).
- **Password reveal:** eye toggle (`aria-pressed`). This is an addition to Stitch, for
  parents typing on phones.

## 8. Departures from Stitch, and open items

| Item | Decision |
| --- | --- |
| "Font: Bubblegum Sans + Varela Round" pill in the header | Dropped: it was a design annotation, not UI |
| Stitch "This content was generated…" banner, "Remix in Stitch" | Stitch chrome, not part of the design |
| Apple button | Became **Phone** (OTP), see §6 |
| Play Buddy illustrated kid avatars | Replaced with lucide icons (Blocks / Bike / Rocket) in logo-coloured circles. The Stitch artwork isn't a licensed project asset. **Swap in client illustrations when they're supplied.** |
| Play Buddy value | Saved to `localStorage` (`graphene:play-buddy`) on successful sign-up. **Not yet stored on the account.** Storing it needs a decision on where (e.g. `CustomerProfile.preferences`) and a server write. |
| `/reset-password` page | **Not built yet.** The reset email links there, so it is needed before password reset works end to end. |
| Logo | Uses the 1024 px square PNG as supplied, with its cream circle, shown at 44 px. A transparent or SVG version would look sharper on dark grounds later. |

## 9. Verification

- Rendered with a production build (`next build && next start`) in Chrome at 1440 px,
  and compared section by section with Stitch at the same width: header, card, tabs,
  fields, CTA, quick sign-in and footer, for both the Log In and Sign Up states.
- Mobile: checked at 390 px. Fields stack, chips go vertical, the header button
  shortens to "Store", and nothing overflows.
- States tested: "Forgot password?" with an empty email (field error); Phone panel open;
  failed sign-in against the real Better Auth API (error message shown). Successful
  sign-up was **not** tested, because it creates a user and sends email.
- `npm run typecheck`, ESLint on the changed files, and `next build` all pass.
