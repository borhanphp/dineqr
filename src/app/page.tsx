"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  ArrowRight,
  BellRing,
  Building2,
  CheckCircle2,
  ChefHat,
  CreditCard,
  ExternalLink,
  QrCode,
  Receipt,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Utensils,
} from "lucide-react";
import { Restaurant } from "@/lib/types";

// The seeded demo restaurant uses fixed table tokens (see prisma/seed.mjs).
// Real restaurants get random tokens that only appear on their printed QR codes.
const demoTablePath = (table: string) =>
  `/r/sultans-lounge/table/${table}?k=sultans-demo-${table.toLowerCase()}`;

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
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "http://localhost:3000";
    const targetUrl = `${origin}${demoTablePath(selectedDemoTable)}`;
    QRCode.toDataURL(targetUrl, {
      width: 240,
      margin: 2,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then(setSampleQrUrl)
      .catch(() => {});
  }, [selectedDemoTable]);

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Top Navbar */}
      <nav className="border-b border-white/10 bg-slate-950/80 backdrop-blur-md sticky top-0 z-30">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-slate-950 font-extrabold shadow-lg">
              <QrCode className="h-6 w-6" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-white">
                DineQR <span className="text-amber-400">BD</span>
              </span>
              <span className="block text-[10px] text-slate-400 uppercase tracking-widest">
                Smart Table QR Ordering & Pay
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-xs font-bold text-white transition"
            >
              Restaurant Dashboard
            </Link>
            <Link
              href="/register"
              className="rounded-xl bg-amber-500 hover:bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg transition"
            >
              + Register Restaurant
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section + Live Interactive QR Simulator */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left 7 Cols */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/15 border border-amber-400/30 px-4 py-1.5 text-xs font-bold text-amber-300">
              <Sparkles className="h-4 w-4" />
              <span>
                PostgreSQL + Prisma • Multi-Round Table Tabs • Bangladeshi Gateways
              </span>
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.12]">
              Scan Table QR.{" "}
              <span className="text-amber-400">Order to Kitchen.</span>{" "}
              <span className="text-emerald-400">Pay After Eating.</span>
            </h1>

            <p className="text-base text-slate-300 leading-relaxed max-w-2xl">
              Every restaurant table gets a unique QR code. Customers sit down,
              scan the QR code on their table, browse the full interactive menu,
              place multiple rounds of orders during their meal, call the waiter
              with one tap, and pay their combined table bill via{" "}
              <strong className="text-white">
                bKash, Nagad, Bangla QR, Rocket, Upay, SSLCommerz Card, Digital
                Wallet, or Cash
              </strong>
              .
            </p>

            {/* Primary CTA Buttons */}
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href={demoTablePath(selectedDemoTable)}
                className="inline-flex items-center gap-2 rounded-2xl bg-amber-500 hover:bg-amber-400 px-6 py-4 text-sm font-extrabold text-slate-950 shadow-xl transition"
              >
                <Smartphone className="h-5 w-5" />
                <span>Try Customer Table {selectedDemoTable} App</span>
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 px-6 py-4 text-sm font-extrabold text-slate-950 shadow-xl transition"
              >
                <ChefHat className="h-5 w-5" />
                <span>Open Restaurant Backend Dashboard</span>
              </Link>

              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/5 hover:bg-white/10 px-5 py-4 text-sm font-bold text-white transition"
              >
                <Building2 className="h-5 w-5 text-amber-400" />
                <span>Register New Restaurant</span>
              </Link>
            </div>

            {/* Supported Payment Gateways Pill Strip */}
            <div className="pt-4 border-t border-white/10">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                Integrated Bangladesh Payment Gateways & Methods
              </p>
              <div className="flex flex-wrap gap-2">
                {[
                  { name: "bKash Tokenized", bg: "bg-[#E2136E]" },
                  { name: "Nagad Merchant", bg: "bg-[#F7941D]" },
                  { name: "Bangla QR (NPSB)", bg: "bg-emerald-600" },
                  { name: "DBBL Rocket", bg: "bg-[#8C3494]" },
                  { name: "Upay Wallet", bg: "bg-[#0054A6]" },
                  { name: "SSLCommerz Cards", bg: "bg-blue-700" },
                  { name: "Digital Wallet", bg: "bg-slate-700" },
                  { name: "Cash at Table", bg: "bg-amber-600" },
                ].map((b) => (
                  <span
                    key={b.name}
                    className={`${b.bg} rounded-xl px-3 py-1.5 text-xs font-extrabold text-white shadow`}
                  >
                    {b.name}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Right 5 Cols: Interactive Table QR Card Simulator */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-white text-slate-900 p-6 shadow-2xl border-4 border-amber-400">
              <div className="flex items-center justify-between border-b pb-3">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600">
                    Interactive Table Tent Preview
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Sultan&apos;s Kacchi & Grill Lounge
                  </h3>
                </div>
                <span className="rounded-xl bg-slate-900 px-3 py-1 text-xs font-extrabold text-amber-400">
                  Table {selectedDemoTable}
                </span>
              </div>

              {/* Select Table Switcher */}
              <div className="mt-3">
                <label className="block text-[11px] font-bold text-slate-500 mb-1.5">
                  Select a Demo Table to Scan or Open:
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "T1", desc: "Active Tab (2 Rounds)" },
                    { id: "T2", desc: "Fresh Empty Table" },
                    { id: "T3", desc: "Ready to Pay Bill" },
                  ].map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setSelectedDemoTable(t.id)}
                      className={`rounded-xl p-2 text-center border transition ${
                        selectedDemoTable === t.id
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      <div className="text-xs font-extrabold">Table {t.id}</div>
                      <div className="text-[10px] opacity-80">{t.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* QR Image */}
              <div className="my-5 text-center">
                <div className="mx-auto inline-block rounded-2xl border-2 border-slate-900 p-3 bg-white shadow-md">
                  {sampleQrUrl ? (
                    <img
                      src={sampleQrUrl}
                      alt="Table QR Code"
                      className="h-48 w-48 mx-auto"
                    />
                  ) : (
                    <div className="h-48 w-48 flex items-center justify-center">
                      <QrCode className="h-10 w-10 text-slate-300" />
                    </div>
                  )}
                </div>
                <p className="mt-2 text-xs font-bold text-slate-700">
                  Scan with your phone or click below to open Table{" "}
                  {selectedDemoTable}
                </p>
              </div>

              <Link
                href={demoTablePath(selectedDemoTable)}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-slate-900 hover:bg-slate-800 py-3.5 text-xs font-extrabold text-amber-400 shadow-lg transition"
              >
                <ExternalLink className="h-4 w-4" />
                <span>
                  Launch Customer Screen for Table {selectedDemoTable} →
                </span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* How the 4-Step Flow Works */}
      <section className="border-t border-white/10 bg-slate-900/60 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="text-2xl font-extrabold text-white text-center">
            Complete End-to-End Restaurant QR Workflow
          </h2>
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                step: "01",
                title: "Scan Table QR Code",
                desc: "Every table has its own unique QR code (/r/[slug]/table/T1). Customers scan to view the live categorized menu immediately.",
                icon: QrCode,
              },
              {
                step: "02",
                title: "Multi-Round Ordering",
                desc: "Customers place Round 1 (starters/mains) and can order Round 2 or 3 (drinks/desserts) anytime during their meal on one combined tab.",
                icon: Utensils,
              },
              {
                step: "03",
                title: "Live Kitchen & Waiter Bell",
                desc: "Kitchen updates status (Pending → Preparing → Ready → Served) in real time. Guests can tap 'Call Waiter' or request water anytime.",
                icon: BellRing,
              },
              {
                step: "04",
                title: "Split Bill & Pay in BDT",
                desc: "After finishing their meal, guests split the bill, add a tip, and pay via bKash, Nagad, Bangla QR, Rocket, Card, or Cash.",
                icon: CreditCard,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-3xl bg-white/5 border border-white/10 p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-amber-400">
                      STEP {item.step}
                    </span>
                    <Icon className="h-5 w-5 text-emerald-400" />
                  </div>
                  <h3 className="text-base font-extrabold text-white">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Registered Restaurants Directory */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-extrabold text-white">
              Registered Restaurants on Platform ({restaurants.length})
            </h2>
            <p className="text-xs text-slate-400">
              Click any restaurant below to open its customer QR table menu or
              backend admin dashboard
            </p>
          </div>
          <Link
            href="/register"
            className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950"
          >
            + Add Your Restaurant
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {restaurants.map((rest) => (
            <div
              key={rest.id}
              className="rounded-3xl bg-white/5 border border-white/10 p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-extrabold text-white">
                    {rest.name}
                  </h3>
                  <span className="rounded-full bg-emerald-500/20 px-3 py-0.5 text-xs font-bold text-emerald-300">
                    /{rest.slug}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-300">{rest.description}</p>
                <p className="mt-2 text-[11px] text-slate-400">{rest.address}</p>
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
                <Link
                  href={
                    rest.slug === "sultans-lounge"
                      ? demoTablePath("T1")
                      : `/r/${rest.slug}/table/T1`
                  }
                  className="flex-1 rounded-xl bg-amber-500 hover:bg-amber-400 py-2.5 text-center text-xs font-extrabold text-slate-950"
                >
                  Customer Table T1 Menu
                </Link>
                <Link
                  href="/register?mode=login"
                  className="flex-1 rounded-xl bg-white/10 hover:bg-white/20 py-2.5 text-center text-xs font-bold text-white"
                >
                  Owner Sign In
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

