import { ArrowRight, Package, Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AccountNav } from "@/components/account/account-nav";
import { AppearanceSettings } from "@/components/account/appearance-settings";
import { HoloGiftPack } from "@/components/account/holo-gift-pack";
import { CopyCodeButton } from "@/components/account/copy-code-button";
import { KidProfiles } from "@/components/account/kid-profiles";
import { ContactForm, FaqList } from "@/components/account/help-and-contact";
import { ProfileForm } from "@/components/account/profile-form";
import { ActionToast, BagDrawer } from "@/components/storefront/bag-drawer";
import { SiteFooter } from "@/components/storefront/site-footer";
import { SiteHeader } from "@/components/storefront/site-header";
import { StorefrontProvider } from "@/components/storefront/storefront-provider";
import type { OrderStatus } from "@/generated/prisma/client";
import { formatInr } from "@/lib/money";
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_PHONE_TEL } from "@/lib/site";
import { cn } from "@/lib/utils";
import { STORE_TIME_ZONE, todayIso } from "@/modules/kids/age";
import { getWelcomeOffer, listOffers } from "@/modules/coupons/service";
import { listKids } from "@/modules/kids/service";
import { requireUser } from "@/server/authz";
import { getAccountOverview } from "@/server/dal/account";

// Account page (layout from the owner's Stitch design). Private data: the session is
// checked here (proxy is not a security boundary, RFC §5.2) and nothing is cached (§11.1).

export const metadata: Metadata = { title: "My account · Graphene Toys", robots: { index: false, follow: false } };

const PHONE_PLACEHOLDER_EMAIL = "@phone.graphenetoy.invalid";

const STATUS_LABELS: Record<OrderStatus, { label: string; className: string }> = {
  PENDING_PAYMENT: { label: "Awaiting payment", className: "bg-amber-100 text-amber-900" },
  CONFIRMED: { label: "Confirmed", className: "bg-sky-100 text-light-primary" },
  PROCESSING: { label: "Packing your toys", className: "bg-sky-100 text-light-primary" },
  READY_TO_SHIP: { label: "Ready to ship", className: "bg-sky-100 text-light-primary" },
  SHIPPED: { label: "In transit", className: "bg-sky-100 text-light-primary" },
  DELIVERED: { label: "Delivered", className: "bg-emerald-100 text-emerald-800" },
  CANCELLED: { label: "Cancelled", className: "bg-light-surface-container text-light-on-surface-variant" },
  RETURN_REQUESTED: { label: "Return requested", className: "bg-rose-100 text-light-secondary" },
  RETURNED: { label: "Returned", className: "bg-light-surface-container text-light-on-surface-variant" },
};

const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

const cardClass = "scroll-mt-28 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 shadow-sm lg:p-7";

function initials(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "GT"
  );
}

function SectionHeading({ title, description, aside }: { title: string; description: string; aside?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-light-outline-variant pb-5">
      <div>
        <h2 className="font-headline text-headline-md text-light-on-surface">{title}</h2>
        <p className="mt-1 font-body text-body-md text-light-on-surface-variant">{description}</p>
      </div>
      {aside}
    </div>
  );
}

export default function AccountPage() {
  return (
    <StorefrontProvider>
      <div className="flex min-h-screen flex-col bg-light-surface text-light-on-surface font-body">
        <SiteHeader />
        <main id="top" className="mx-auto w-full max-w-6xl flex-1 px-gutter-md pt-gutter-xl pb-section-lg lg:px-page-margin">
          <Suspense fallback={<AccountSkeleton />}>
            <AccountContent />
          </Suspense>
        </main>
        <SiteFooter />
        <BagDrawer />
        <ActionToast />
      </div>
    </StorefrontProvider>
  );
}

async function AccountContent() {
  const session = await requireUser();
  const { user } = session;
  const overview = await getAccountOverview(user.id);

  const email = user.email.endsWith(PHONE_PLACEHOLDER_EMAIL) ? null : user.email;
  const phone = user.phoneNumber ?? null;
  const address = overview.defaultAddress
    ? [overview.defaultAddress.addressLine1, overview.defaultAddress.addressLine2, overview.defaultAddress.city, overview.defaultAddress.pincode]
        .filter(Boolean)
        .join(", ")
    : null;
  const firstName = user.name.split(" ")[0] || "there";

  const stats = [
    { label: "Active orders", value: overview.activeOrderCount, className: "text-light-primary" },
    { label: "Orders placed", value: overview.orderCount, className: "text-emerald-700" },
    { label: "Saved addresses", value: overview.addressCount, className: "text-light-secondary" },
  ];

  return (
    <>
      {/* Greeting */}
      <section className="flex flex-col gap-6 rounded-xl border border-amber-300/80 bg-linear-to-r from-amber-50 via-sky-50/70 to-rose-50/70 p-5 shadow-sm md:flex-row md:items-center md:justify-between lg:p-7">
        <div className="flex items-center gap-4">
          <span className="relative flex size-16 shrink-0 animate-float-slow items-center justify-center rounded-lg border-2 border-white bg-light-primary font-headline text-headline-md text-light-on-primary shadow-md">
            {initials(user.name)}
          </span>
          <div className="min-w-0">
            <h1 className="font-headline text-headline-lg-mobile text-balance text-light-on-surface lg:text-headline-lg">
              Hi, {firstName}!
            </h1>
            <p className="mt-1 truncate font-body text-body-md text-light-on-surface-variant">
              {[email, phone].filter(Boolean).join(" · ")}
              {email || phone ? " · " : ""}Member since {dateFormat.format(user.createdAt)}
            </p>
          </div>
        </div>
        <ul className="grid grid-cols-3 gap-2.5">
          {stats.map((stat) => (
            <li
              key={stat.label}
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-4 py-3 shadow-sm transition-[translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <p className={cn("font-headline text-headline-md tabular-nums", stat.className)}>{stat.value}</p>
              <p className="font-body text-label-sm text-light-on-surface-variant">{stat.label}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <AccountNav orderCount={overview.orderCount} />
        </aside>

        <div className="flex flex-col gap-6 lg:col-span-9">
          {/* Profile */}
          <section id="my-account" className={cardClass}>
            <ProfileForm
              name={user.name}
              email={email}
              phone={phone}
              phoneVerified={Boolean(user.phoneNumberVerified)}
              address={address}
            />

            <Suspense fallback={<div className="mt-8 h-40 animate-pulse rounded-lg bg-light-surface-container" />}>
              <KidsSection userId={user.id} />
            </Suspense>
          </section>

          {/* Appearance (ADR-039) */}
          <section id="appearance" className={cardClass}>
            <SectionHeading title="Appearance" description="Pick light or dark for the whole site. Saved on this device." />
            <div className="mt-6">
              <AppearanceSettings />
            </div>
          </section>

          {/* Orders */}
          <section id="orders" className={cardClass}>
            <SectionHeading
              title="Manage orders"
              description="Track deliveries and see what's on its way."
              aside={
                overview.orderCount > 0 ? (
                  <span className="font-body text-label-lg text-light-primary">
                    {overview.orderCount} {overview.orderCount === 1 ? "order" : "orders"}
                  </span>
                ) : null
              }
            />
            {overview.orders.length === 0 ? (
              <div className="mt-6 flex flex-col items-center gap-3 rounded-lg bg-amber-50 px-6 py-10 text-center">
                <span className="flex size-12 animate-bounce-gentle items-center justify-center rounded-full bg-white text-amber-600 shadow-sm">
                  <Package className="size-6" aria-hidden="true" />
                </span>
                <p className="font-headline text-title-lg text-light-on-surface">No orders yet</p>
                <p className="max-w-sm font-body text-body-md text-light-on-surface-variant">
                  When you order a toy, you&apos;ll be able to track it right here.
                </p>
                <Link
                  href="/#featured-toys"
                  className="group mt-1 inline-flex items-center gap-2 rounded-full bg-light-primary px-5 py-2.5 font-body text-label-lg text-light-on-primary shadow-sm transition-[background-color,translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:bg-light-primary-container hover:shadow-md"
                >
                  Explore toys
                  <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <ul className="mt-6 flex flex-col gap-4">
                {overview.orders.map((order) => {
                  const status = STATUS_LABELS[order.status];
                  return (
                    <li
                      key={order.id}
                      className="rounded-lg border border-amber-200 bg-amber-50/70 p-4 shadow-sm transition-[translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md lg:p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono text-mono-md text-light-on-surface">Order #{order.orderNumber}</span>
                          <span className={cn("rounded-full px-2.5 py-0.5 font-body text-label-sm", status.className)}>
                            {status.label}
                          </span>
                          <span className="font-body text-label-sm text-light-on-surface-variant">
                            {dateFormat.format(order.createdAt)}
                          </span>
                        </div>
                        <span className="font-mono text-headline-md text-light-on-surface tabular-nums">
                          {formatInr(order.totalPaise)}
                        </span>
                      </div>
                      <Link
                        href={`/account/orders/${encodeURIComponent(order.orderNumber)}`}
                        className="mt-3 inline-flex items-center gap-1.5 font-body text-label-lg text-light-primary hover:underline"
                      >
                        <Truck className="size-4" aria-hidden="true" /> Track order
                      </Link>
                      <ul className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                        {order.items.map((item) => (
                          <li key={item.id} className="rounded-lg bg-light-surface-container-lowest px-4 py-3 shadow-sm">
                            <p className="font-body text-title-md text-light-on-surface">
                              {item.productNameSnapshot}
                              {item.variantNameSnapshot ? ` · ${item.variantNameSnapshot}` : ""}
                            </p>
                            <p className="font-mono text-mono-md text-light-on-surface-variant">
                              Qty {item.quantity} · {formatInr(item.unitPricePaise)}
                            </p>
                          </li>
                        ))}
                      </ul>
                      {order.status === "SHIPPED" ? (
                        <p className="mt-3 inline-flex items-center gap-1.5 font-body text-label-sm text-emerald-700">
                          <Truck className="size-4" aria-hidden="true" />
                          On its way in a gift-ready box
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Gift cards */}
          <section id="gift-cards" className={cardClass}>
            <SectionHeading title="Gift cards" description="Gift cards and coupon codes. Apply a code in your bag at checkout." />
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* The live welcome coupon from the database, sealed in a tear-open holo pack. */}
              <div className="rounded-lg bg-light-surface-container-low p-4 shadow-sm">
                <Suspense fallback={<div className="h-[26rem] animate-pulse rounded-lg bg-light-surface-container" />}>
                  <WelcomePack userId={user.id} firstName={firstName} />
                </Suspense>
              </div>
              <div className="flex flex-col gap-3 rounded-lg bg-amber-50 p-5 shadow-sm">
                <p className="font-headline text-title-lg text-light-on-surface">Offers for you</p>
                <Suspense fallback={<div className="h-32 animate-pulse rounded-lg bg-light-surface-container" />}>
                  <OffersList userId={user.id} />
                </Suspense>
              </div>
            </div>
          </section>

          {/* Help */}
          <section id="help" className={cardClass}>
            <SectionHeading title="Help & quick FAQs" description="Answers on delivery, ages and missing parts." />
            <div className="mt-6">
              <FaqList />
            </div>
          </section>

          {/* Contact */}
          <section id="contact" className={cardClass}>
            <SectionHeading
              title="Contact us"
              description="Friendly human support for orders, parts and account questions."
              aside={
                <div className="flex flex-col items-start gap-1 sm:items-end">
                  <a
                    href={`mailto:${SUPPORT_EMAIL}`}
                    className="font-body text-label-lg text-light-primary underline-offset-2 hover:underline"
                  >
                    {SUPPORT_EMAIL}
                  </a>
                  <a
                    href={`tel:${SUPPORT_PHONE_TEL}`}
                    className="font-body text-label-lg text-light-primary tabular-nums underline-offset-2 hover:underline"
                  >
                    {SUPPORT_PHONE}
                  </a>
                </div>
              }
            />
            <div className="mt-6">
              <ContactForm orderNumbers={overview.orders.map((order) => order.orderNumber)} />
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

// Kids' play profiles (ADR-028). Ages come from the birth date on every visit.
async function KidsSection({ userId }: { userId: string }) {
  const kids = await listKids(userId);
  return <KidProfiles kids={kids} today={todayIso(STORE_TIME_ZONE)} />;
}

function AccountSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your account" className="flex flex-col gap-6">
      <div className="h-32 animate-pulse rounded-xl bg-light-surface-container" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-72 animate-pulse rounded-xl bg-light-surface-container lg:col-span-3" />
        <div className="h-96 animate-pulse rounded-xl bg-light-surface-container lg:col-span-9" />
      </div>
    </div>
  );
}

async function OffersList({ userId }: { userId: string }) {
  const offers = await listOffers(userId, null);
  if (offers.length === 0) {
    return <p className="font-body text-body-md text-light-on-surface-variant">No offers right now. Check back soon!</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {offers.map((offer) => (
        <li key={offer.code} className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-light-outline bg-light-surface-container-lowest p-3">
          <div className="min-w-0">
            <p className="font-headline text-title-md tracking-[0.15em] text-light-primary">{offer.code}</p>
            <p className="font-body text-body-md text-light-on-surface">{offer.title}</p>
            {offer.description ? (
              <p className="font-body text-label-sm text-light-on-surface-variant">{offer.description}</p>
            ) : null}
          </div>
          <CopyCodeButton code={offer.code} />
        </li>
      ))}
    </ul>
  );
}

/** The welcome gift pack, or a short note once the shopper has used it or there isn't one. */
async function WelcomePack({ userId, firstName }: { userId: string; firstName: string }) {
  const offer = await getWelcomeOffer(userId);
  if (!offer) {
    return (
      <div className="flex h-full min-h-48 flex-col items-center justify-center gap-2 text-center">
        <p className="font-headline text-title-lg text-light-on-surface">No welcome gift right now</p>
        <p className="max-w-xs font-body text-body-md text-light-on-surface-variant">
          Welcome gifts are for a first order. Check the offers beside this for what you can use now.
        </p>
      </div>
    );
  }
  return <HoloGiftPack firstName={firstName} offer={offer} />;
}
