"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  ArrowRight,
  BellRing,
  Bike,
  ShoppingBag,
  Building2,
  CheckCircle2,
  ChefHat,
  CreditCard,
  ExternalLink,
  LayoutDashboard,
  Lock,
  MapPin,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrendingUp,
  Utensils,
  Zap,
} from "lucide-react";
import { Restaurant } from "@/lib/types";

// The seeded demo restaurant uses fixed table tokens (see prisma/seed.mjs).
// Real restaurants get random tokens that only appear on their printed QR codes.
const demoTablePath = (table: string) =>
  `/r/sultans-lounge/table/${table}?k=sultans-demo-${table.toLowerCase()}`;

const DEMO_TABLES = [
  { id: "T1", desc: "Active tab · 2 rounds" },
  { id: "T2", desc: "Fresh empty table" },
  { id: "T3", desc: "Ready to pay" },
];

const PAYMENT_METHODS = [
  { name: "bKash", bg: "bg-[#E2136E]" },
  { name: "Nagad", bg: "bg-[#F7941D]" },
  { name: "Bangla QR", bg: "bg-emerald-600" },
  { name: "Rocket", bg: "bg-[#8C3494]" },
  { name: "Upay", bg: "bg-[#0054A6]" },
  { name: "SSLCommerz Cards", bg: "bg-blue-700" },
  { name: "Digital Wallet", bg: "bg-slate-600" },
  { name: "Cash at Table", bg: "bg-amber-600" },
];

const STEPS = [
  {
    title: "Scan the table QR",
    desc: "Each table has its own QR code. Guests scan it and the live menu opens instantly, with no app to install.",
    icon: QrCode,
  },
  {
    title: "Order in rounds",
    desc: "Starters now, mains later, dessert at the end. Every round lands on one running tab for the table.",
    icon: Utensils,
  },
  {
    title: "Kitchen gets it live",
    desc: "Orders move Pending → Preparing → Ready → Served on the kitchen board. Guests can call the waiter in one tap.",
    icon: BellRing,
  },
  {
    title: "Pay after eating",
    desc: "Split the bill, add a tip and pay in BDT by bKash, Nagad, Bangla QR, card or cash.",
    icon: CreditCard,
  },
];

const STATS = [
  { value: "0", label: "apps to install" },
  { value: "8", label: "ways to pay" },
  { value: "∞", label: "order rounds per table" },
  { value: "60s", label: "to set up a restaurant" },
];

function SectionHeading({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: React.ReactNode;
  subtitle?: string;
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-amber-400">
        {eyebrow}
      </span>
      <h2 className="mt-3 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-3 text-sm sm:text-base text-slate-400 leading-relaxed">{subtitle}</p>
      )}
    </div>
  );
}

export default function HomePage() {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [sampleQrUrl, setSampleQrUrl] = useState<string>("");
  const [selectedDemoTable, setSelectedDemoTable] = useState("T1");

  useEffect(() => {
    fetch("/api/restaurants")
      .then((r) => r.json())
      .then((d) => setRestaurants(d.restaurants || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const targetUrl = `${window.location.origin}${demoTablePath(selectedDemoTable)}`;
    QRCode.toDataURL(targetUrl, {
      width: 240,
      margin: 1,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then(setSampleQrUrl)
      .catch(() => {});
  }, [selectedDemoTable]);

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#05070f] font-display text-white">
      {/* Ambient background */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-32 h-[520px] w-[520px] rounded-full bg-amber-500/25 blur-[120px] motion-safe:animate-glow" />
        <div className="absolute top-20 right-[-10rem] h-[480px] w-[480px] rounded-full bg-emerald-500/20 blur-[120px] motion-safe:animate-glow [animation-delay:2s]" />
        <div className="absolute top-[900px] left-1/3 h-[420px] w-[420px] rounded-full bg-fuchsia-600/10 blur-[120px]" />
        <div
          className="absolute inset-x-0 top-0 h-[900px] opacity-[0.35]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
            maskImage: "radial-gradient(ellipse 70% 60% at 50% 0%, black 30%, transparent 100%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 70% 60% at 50% 0%, black 30%, transparent 100%)",
          }}
        />
      </div>

      {/* Navbar */}
      <nav className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#05070f]/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 text-slate-950 shadow-lg shadow-amber-500/30">
              <QrCode className="h-6 w-6" />
            </div>
            <div className="leading-tight">
              <span className="text-lg font-extrabold tracking-tight">
                DineQR <span className="text-amber-400">BD</span>
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                Smart table ordering & pay
              </span>
            </div>
          </Link>

          <div className="hidden items-center gap-7 text-sm font-semibold text-slate-400 md:flex">
            <a href="#how" className="transition hover:text-white">How it works</a>
            <a href="#features" className="transition hover:text-white">Features</a>
            <a href="#restaurants" className="transition hover:text-white">Restaurants</a>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/dashboard"
              className="hidden rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/10 sm:inline-flex"
            >
              Dashboard
            </Link>
            <Link
              href="/register"
              className="rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:bg-amber-300"
            >
              Get started
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-6 lg:pb-24 lg:pt-20">
        <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-12">
          {/* Copy */}
          <div className="space-y-7 lg:col-span-7 motion-safe:animate-fade-up">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/5 py-1.5 pl-1.5 pr-4 text-xs font-semibold text-slate-300 backdrop-blur">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 motion-safe:animate-ping" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                </span>
                Live demo
              </span>
              Built for restaurants in Bangladesh 🇧🇩
            </div>

            <h1 className="text-[2.6rem] font-extrabold leading-[1.05] tracking-tight sm:text-6xl lg:text-[4.2rem]">
              Scan the table.
              <br />
              <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-orange-500 bg-clip-text text-transparent">
                Order to kitchen.
              </span>
              <br />
              <span className="bg-gradient-to-r from-emerald-300 to-teal-400 bg-clip-text text-transparent">
                Pay after eating.
              </span>
            </h1>

            <p className="text-base font-semibold text-amber-200/80">
              স্ক্যান করুন • অর্ডার দিন • খাওয়ার পরে পেমেন্ট করুন
            </p>

            <p className="max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg">
              Every table gets its own QR code. Guests browse your menu, order in
              as many rounds as they like, call the waiter with one tap and pay the
              whole table bill with{" "}
              <span className="font-semibold text-white">bKash, Nagad, Bangla QR, card or cash</span>.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={demoTablePath(selectedDemoTable)}
                className="group relative inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-6 py-4 text-sm font-extrabold text-slate-950 shadow-[0_10px_40px_-10px_rgba(251,191,36,0.7)] transition hover:-translate-y-0.5 hover:shadow-[0_16px_50px_-10px_rgba(251,191,36,0.9)]"
              >
                <Smartphone className="h-5 w-5" />
                Try the guest experience
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-2.5 rounded-2xl border border-white/15 bg-white/5 px-6 py-4 text-sm font-bold text-white backdrop-blur transition hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/10"
              >
                <Building2 className="h-5 w-5 text-amber-400" />
                Register your restaurant
              </Link>
              <Link
                href="/r/sultans-lounge/order"
                className="inline-flex items-center gap-1.5 px-2 py-4 text-sm font-bold text-sky-300 transition hover:text-sky-200"
              >
                <Bike className="h-4 w-4" />
                Order pickup or delivery
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 px-2 py-4 text-sm font-bold text-emerald-300 transition hover:text-emerald-200"
              >
                <ChefHat className="h-4 w-4" />
                See the kitchen dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <dl className="grid max-w-xl grid-cols-2 gap-x-6 gap-y-4 border-t border-white/10 pt-7 sm:grid-cols-4">
              {STATS.map((s) => (
                <div key={s.label}>
                  <dt className="sr-only">{s.label}</dt>
                  <dd className="text-3xl font-extrabold tracking-tight text-white">{s.value}</dd>
                  <dd className="mt-0.5 text-xs font-medium text-slate-500">{s.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Interactive table tent */}
          <div className="relative lg:col-span-5">
            <div
              aria-hidden
              className="absolute inset-6 rounded-[2.5rem] bg-gradient-to-br from-amber-400/40 via-orange-500/30 to-emerald-400/30 blur-3xl"
            />

            {/* Floating live events */}
            <div className="absolute -left-10 top-10 z-20 hidden motion-safe:animate-float xl:block">
              <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-900/90 px-4 py-3 shadow-2xl backdrop-blur">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20">
                  <ChefHat className="h-5 w-5 text-amber-400" />
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400">Table T1 · Round 2</p>
                  <p className="text-xs font-extrabold text-white">Kacchi Biryani ×2 → Preparing</p>
                </div>
              </div>
            </div>

            <div className="absolute -right-8 top-[46%] z-20 hidden motion-safe:animate-float-slow [animation-delay:1.5s] xl:block">
              <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-900/90 px-4 py-3 shadow-2xl backdrop-blur">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E2136E]/20">
                  <CheckCircle2 className="h-5 w-5 text-[#ff4fa0]" />
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400">Table T3 paid</p>
                  <p className="text-xs font-extrabold text-white">৳1,240 via bKash</p>
                </div>
              </div>
            </div>

            <div className="absolute -left-6 bottom-16 z-20 hidden motion-safe:animate-float [animation-delay:3s] xl:block">
              <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-900/90 px-4 py-3 shadow-2xl backdrop-blur">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20">
                  <BellRing className="h-5 w-5 text-emerald-400" />
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400">Just now</p>
                  <p className="text-xs font-extrabold text-white">Table T2 called the waiter</p>
                </div>
              </div>
            </div>

            <div className="relative mx-auto max-w-md rounded-[2rem] bg-gradient-to-br from-amber-300 via-orange-400 to-emerald-400 p-[2px] shadow-2xl lg:rotate-[1.5deg] transition duration-500 hover:rotate-0">
              <div className="rounded-[calc(2rem-2px)] bg-white p-6 text-slate-900">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-orange-500">
                      Scan to order
                    </span>
                    <h3 className="text-lg font-extrabold leading-tight">
                      Sultan&apos;s Kacchi & Grill Lounge
                    </h3>
                  </div>
                  <span className="shrink-0 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-extrabold text-amber-400">
                    Table {selectedDemoTable}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1.5">
                  {DEMO_TABLES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedDemoTable(t.id)}
                      aria-pressed={selectedDemoTable === t.id}
                      className={`rounded-xl px-1 py-2 text-center transition ${
                        selectedDemoTable === t.id
                          ? "bg-slate-900 text-white shadow-md"
                          : "text-slate-600 hover:bg-white"
                      }`}
                    >
                      <div className="text-xs font-extrabold">Table {t.id}</div>
                      <div className="text-[10px] font-medium opacity-75">{t.desc}</div>
                    </button>
                  ))}
                </div>

                <div className="my-6 flex justify-center">
                  <div className="relative rounded-3xl bg-white p-3 shadow-[0_8px_30px_rgba(15,23,42,0.15)] ring-1 ring-slate-200">
                    {/* corner brackets */}
                    <span className="absolute -left-1 -top-1 h-6 w-6 rounded-tl-xl border-l-4 border-t-4 border-orange-500" />
                    <span className="absolute -right-1 -top-1 h-6 w-6 rounded-tr-xl border-r-4 border-t-4 border-orange-500" />
                    <span className="absolute -bottom-1 -left-1 h-6 w-6 rounded-bl-xl border-b-4 border-l-4 border-orange-500" />
                    <span className="absolute -bottom-1 -right-1 h-6 w-6 rounded-br-xl border-b-4 border-r-4 border-orange-500" />
                    {sampleQrUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={sampleQrUrl} alt={`QR code for demo table ${selectedDemoTable}`} className="h-48 w-48" />
                    ) : (
                      <div className="flex h-48 w-48 items-center justify-center">
                        <QrCode className="h-10 w-10 text-slate-300" />
                      </div>
                    )}
                  </div>
                </div>

                <p className="text-center text-xs font-semibold text-slate-500">
                  Point your phone camera here, or tap below
                </p>

                <Link
                  href={demoTablePath(selectedDemoTable)}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3.5 text-sm font-extrabold text-amber-400 shadow-lg transition hover:bg-slate-800"
                >
                  <ExternalLink className="h-4 w-4" />
                  Open Table {selectedDemoTable} on this device
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Payment marquee */}
      <section className="relative border-y border-white/[0.06] bg-white/[0.02] py-6">
        <p className="mb-4 text-center text-[11px] font-extrabold uppercase tracking-[0.25em] text-slate-500">
          Guests pay the way they already do
        </p>
        <div className="relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
          <div className="flex w-max gap-3 motion-safe:animate-marquee hover:[animation-play-state:paused]">
            {[...PAYMENT_METHODS, ...PAYMENT_METHODS].map((p, i) => (
              <span
                key={`${p.name}-${i}`}
                aria-hidden={i >= PAYMENT_METHODS.length}
                className={`${p.bg} whitespace-nowrap rounded-2xl px-5 py-2.5 text-sm font-extrabold text-white shadow-lg`}
              >
                {p.name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="relative mx-auto max-w-7xl scroll-mt-24 px-4 py-20 sm:px-6 lg:py-28">
        <SectionHeading
          eyebrow="How it works"
          title={
            <>
              From QR scan to paid bill in{" "}
              <span className="bg-gradient-to-r from-amber-300 to-orange-500 bg-clip-text text-transparent">
                four steps
              </span>
            </>
          }
          subtitle="No app downloads, no waiting for the menu, no chasing the bill."
        />

        <div className="relative mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <div
            aria-hidden
            className="absolute left-[12%] right-[12%] top-8 hidden h-px bg-gradient-to-r from-amber-400/0 via-amber-400/50 to-emerald-400/0 lg:block"
          />
          {STEPS.map((item, i) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="group relative rounded-3xl border border-white/[0.08] bg-gradient-to-b from-white/[0.06] to-white/[0.01] p-6 transition duration-300 hover:-translate-y-1 hover:border-amber-400/40"
              >
                <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 shadow-lg shadow-orange-500/30 transition group-hover:scale-105">
                  <Icon className="h-7 w-7 text-slate-950" />
                  <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#05070f] bg-emerald-400 text-[11px] font-extrabold text-slate-950">
                    {i + 1}
                  </span>
                </div>
                <h3 className="mt-5 text-lg font-extrabold text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Feature bento */}
      <section id="features" className="relative mx-auto max-w-7xl scroll-mt-24 px-4 pb-20 sm:px-6 lg:pb-28">
        <SectionHeading
          eyebrow="Everything in one place"
          title="Built for the guest, the kitchen and the owner"
        />

        <div className="mt-14 grid grid-cols-1 gap-5 lg:grid-cols-6">
          {/* Kitchen board */}
          <div className="overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-white/[0.07] to-white/[0.01] p-6 lg:col-span-4">
            <div className="flex items-center gap-2 text-amber-400">
              <ChefHat className="h-5 w-5" />
              <span className="text-xs font-extrabold uppercase tracking-wider">Live kitchen board</span>
            </div>
            <h3 className="mt-2 text-xl font-extrabold">Every order, every table, one screen</h3>
            <p className="mt-1 text-sm text-slate-400">
              Move tickets along with one tap. Waiter calls and water requests show up beside them.
            </p>

            <div className="mt-6 grid grid-cols-3 gap-3 text-slate-900">
              {[
                {
                  col: "Pending",
                  dot: "bg-amber-400",
                  cards: [{ t: "T2", items: "Borhani ×3" }],
                },
                {
                  col: "Preparing",
                  dot: "bg-orange-500",
                  cards: [
                    { t: "T1", items: "Kacchi Biryani ×2" },
                    { t: "T4", items: "Chicken Tikka ×1" },
                  ],
                },
                {
                  col: "Served",
                  dot: "bg-emerald-500",
                  cards: [{ t: "T3", items: "Firni ×2" }],
                },
              ].map((c) => (
                <div key={c.col} className="rounded-2xl bg-white/[0.04] p-2.5 ring-1 ring-white/10">
                  <div className="mb-2 flex items-center gap-1.5 px-1 text-[11px] font-extrabold text-slate-300">
                    <span className={`h-2 w-2 rounded-full ${c.dot}`} />
                    {c.col}
                  </div>
                  <div className="space-y-2">
                    {c.cards.map((card) => (
                      <div key={card.t} className="rounded-xl bg-white p-2.5 shadow">
                        <div className="text-[10px] font-extrabold text-orange-600">Table {card.t}</div>
                        <div className="text-[11px] font-bold leading-snug sm:text-xs">{card.items}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Owner revenue */}
          <div className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-emerald-500/15 to-white/[0.01] p-6 lg:col-span-2">
            <div className="flex items-center gap-2 text-emerald-400">
              <LayoutDashboard className="h-5 w-5" />
              <span className="text-xs font-extrabold uppercase tracking-wider">Owner dashboard</span>
            </div>
            <h3 className="mt-2 text-xl font-extrabold">Know today&apos;s numbers</h3>
            <p className="mt-1 text-sm text-slate-400">
              Revenue, open tabs and payments, updated as tables pay.
            </p>
            <div className="mt-6 rounded-2xl bg-slate-950/60 p-4 ring-1 ring-white/10">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-400">Today&apos;s revenue</span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                  <TrendingUp className="h-3.5 w-3.5" /> live
                </span>
              </div>
              <div className="mt-1 text-3xl font-extrabold">৳18,450</div>
              <div className="mt-4 flex h-16 items-end gap-1.5">
                {[35, 50, 30, 65, 45, 80, 60, 95].map((h, i) => (
                  <div
                    key={i}
                    style={{ height: `${h}%` }}
                    className="flex-1 rounded-t-md bg-gradient-to-t from-emerald-600 to-emerald-300"
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Guest */}
          <div className="rounded-3xl border border-white/[0.08] bg-gradient-to-br from-amber-500/15 to-white/[0.01] p-6 lg:col-span-2">
            <div className="flex items-center gap-2 text-amber-400">
              <Smartphone className="h-5 w-5" />
              <span className="text-xs font-extrabold uppercase tracking-wider">For guests</span>
            </div>
            <h3 className="mt-2 text-xl font-extrabold">Menu in their pocket</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              {[
                "Browse by category with prices in BDT",
                "Order more anytime on the same tab",
                "Call the waiter in one tap",
                "Split the bill and add a tip",
              ].map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  {f}
                </li>
              ))}
            </ul>
          </div>

          {/* Security */}
          <div className="rounded-3xl border border-white/[0.08] bg-gradient-to-br from-sky-500/10 to-white/[0.01] p-6 lg:col-span-2">
            <div className="flex items-center gap-2 text-sky-400">
              <ShieldCheck className="h-5 w-5" />
              <span className="text-xs font-extrabold uppercase tracking-wider">Secure by design</span>
            </div>
            <h3 className="mt-2 text-xl font-extrabold">No prank orders</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              {[
                "Each printed QR carries a secret table key",
                "Prices are always calculated on the server",
                "Each restaurant's data is kept separate",
              ].map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                  {f}
                </li>
              ))}
            </ul>
          </div>

          {/* Setup */}
          <div className="rounded-3xl border border-white/[0.08] bg-gradient-to-br from-fuchsia-500/10 to-white/[0.01] p-6 lg:col-span-2">
            <div className="flex items-center gap-2 text-fuchsia-400">
              <Zap className="h-5 w-5" />
              <span className="text-xs font-extrabold uppercase tracking-wider">Fast setup</span>
            </div>
            <h3 className="mt-2 text-xl font-extrabold">Live in a minute</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              {[
                "Starter menu and 4 tables created for you",
                "Printable QR card for every table",
                "Add your bKash and Nagad numbers",
              ].map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-fuchsia-400" />
                  {f}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Restaurants directory */}
      {restaurants.length > 0 && (
        <section id="restaurants" className="relative mx-auto max-w-7xl scroll-mt-24 px-4 pb-20 sm:px-6 lg:pb-28">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-amber-400">
                On the platform
              </span>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight">
                Restaurants using DineQR{" "}
                <span className="text-slate-500">({restaurants.length})</span>
              </h2>
            </div>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2.5 text-xs font-extrabold text-amber-300 transition hover:bg-amber-400/20"
            >
              + Add your restaurant
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {restaurants.map((rest) => (
              <div
                key={rest.id}
                className="group flex flex-col justify-between gap-5 rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6 transition duration-300 hover:-translate-y-1 hover:border-amber-400/30 hover:bg-white/[0.05]"
              >
                <div>
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 text-lg font-extrabold text-slate-950 shadow-lg shadow-orange-500/20">
                      {rest.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-extrabold">{rest.name}</h3>
                      <span className="text-xs font-semibold text-emerald-400">/{rest.slug}</span>
                    </div>
                  </div>
                  {rest.description && (
                    <p className="mt-4 line-clamp-2 text-sm text-slate-400">{rest.description}</p>
                  )}
                  {rest.address && (
                    <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-500">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      {rest.address}
                    </p>
                  )}
                </div>

                <div className="flex gap-2 border-t border-white/[0.08] pt-4">
                  {(rest.pickupEnabled || rest.deliveryEnabled) && !rest.onlineOrdersPaused ? (
                    <Link
                      href={`/r/${rest.slug}/order`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 py-2.5 text-center text-xs font-extrabold text-slate-950 transition hover:bg-amber-300"
                    >
                      {rest.deliveryEnabled ? <Bike className="h-3.5 w-3.5" /> : <ShoppingBag className="h-3.5 w-3.5" />}
                      {rest.deliveryEnabled ? "Order delivery / pickup" : "Order for pickup"}
                    </Link>
                  ) : (
                    <Link
                      href={
                        rest.slug === "sultans-lounge"
                          ? demoTablePath("T1")
                          : `/r/${rest.slug}/table/T1`
                      }
                      className="flex-1 rounded-xl bg-amber-400 py-2.5 text-center text-xs font-extrabold text-slate-950 transition hover:bg-amber-300"
                    >
                      View menu
                    </Link>
                  )}
                  <Link
                    href="/register?mode=login"
                    className="flex-1 rounded-xl bg-white/[0.07] py-2.5 text-center text-xs font-bold text-white transition hover:bg-white/[0.12]"
                  >
                    Owner sign in
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Final CTA */}
      <section className="relative mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 p-8 text-slate-950 shadow-2xl sm:p-14">
          <div aria-hidden className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/20 blur-3xl" />
          <div aria-hidden className="absolute -bottom-24 left-10 h-72 w-72 rounded-full bg-emerald-300/30 blur-3xl" />
          <QrCode aria-hidden className="absolute -bottom-10 -right-6 h-56 w-56 rotate-12 text-slate-950/10" />

          <div className="relative max-w-2xl">
            <h2 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Put a QR menu on every table tonight.
            </h2>
            <p className="mt-4 text-base font-semibold text-slate-900/80 sm:text-lg">
              Register in a minute, print your table cards and let guests order and pay from their phones.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="group inline-flex items-center gap-2 rounded-2xl bg-slate-950 px-6 py-4 text-sm font-extrabold text-white shadow-xl transition hover:-translate-y-0.5 hover:bg-slate-900"
              >
                Register your restaurant
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
              </Link>
              <Link
                href={demoTablePath("T1")}
                className="inline-flex items-center gap-2 rounded-2xl bg-white/30 px-6 py-4 text-sm font-extrabold text-slate-950 backdrop-blur transition hover:bg-white/45"
              >
                <Smartphone className="h-4 w-4" />
                Try the demo table
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative border-t border-white/[0.06]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-amber-300 to-orange-500 text-slate-950">
              <QrCode className="h-4 w-4" />
            </div>
            <span className="font-bold text-slate-300">
              DineQR <span className="text-amber-400">BD</span>
            </span>
            <span>· Smart table ordering for Bangladesh</span>
          </div>
          <div className="flex items-center gap-5 font-semibold">
            <Link href="/register" className="hover:text-white">Register</Link>
            <Link href="/register?mode=login" className="hover:text-white">Sign in</Link>
            <Link href="/dashboard" className="hover:text-white">Dashboard</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
