"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Mail,
  MapPin,
  Phone,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";

export default function RestaurantRegisterPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"REGISTER" | "LOGIN">("REGISTER");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [bkashNumber, setBkashNumber] = useState("");
  const [nagadNumber, setNagadNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showError = (msg: string) => {
    setError(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setError(""), 5000);
  };

  const dismissError = () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setError("");
  };

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  // /register?mode=login opens the sign-in tab (used by the dashboard redirect).
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("mode") === "login") {
      setMode("LOGIN");
    }
  }, []);

  const handleNameChange = (val: string) => {
    setName(val);
    setSlug(
      val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    dismissError();
    setLoading(true);
    try {
      const res = await fetch(mode === "LOGIN" ? "/api/auth/login" : "/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "LOGIN"
            ? { email, password }
            : {
                name,
                slug,
                description,
                address,
                phone,
                email,
                password,
                bkashNumber: bkashNumber || undefined,
                nagadNumber: nagadNumber || undefined,
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || "Failed to authenticate");
        setLoading(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      showError("Network error occurred. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col justify-between p-4 sm:p-8">
      {error && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed top-4 right-4 left-4 sm:left-auto z-50 flex items-start gap-2.5 rounded-2xl bg-slate-900 px-4 py-3 text-xs font-bold text-white shadow-2xl border border-red-500/50 sm:max-w-sm"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
          <span className="flex-1 leading-relaxed">{error}</span>
          <button
            type="button"
            onClick={dismissError}
            aria-label="Dismiss"
            className="shrink-0 rounded-md p-0.5 text-slate-400 hover:text-white hover:bg-white/10 transition"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="mx-auto w-full max-w-5xl">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-white/20 transition"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Platform Home</span>
          </Link>

          <Link
            href="/dashboard"
            className="text-xs font-bold text-amber-400 hover:underline"
          >
            Open Demo Restaurant Dashboard →
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Pitch Column */}
          <div className="lg:col-span-5 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/15 border border-amber-400/30 px-3.5 py-1.5 text-xs font-bold text-amber-300">
              <QrCode className="h-4 w-4" />
              <span>DineQR BD • Restaurant Partner Onboarding</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Turn Every Dining Table into a{" "}
              <span className="text-amber-400">Smart QR Menu & Self-Checkout</span>.
            </h1>

            <p className="text-sm text-slate-300 leading-relaxed">
              Register your restaurant in 60 seconds. Get instant printable QR codes
              for every table, live kitchen order board, waiter service bell, and
              Bangladeshi payment gateway checkout (bKash, Nagad, Bangla QR, Rocket,
              Upay, SSLCommerz & Cash).
            </p>

            <div className="space-y-3 rounded-3xl bg-white/5 border border-white/10 p-5">
              {[
                "Auto-generates starter menu & 4 QR dining tables immediately",
                "Multi-round table tab: guests order throughout the meal & pay once",
                "Built-in bKash, Nagad, Bangla QR, Card & Cash checkout",
                "Live Kitchen & Waiter Order Board (Pending → Preparing → Served)",
              ].map((feat) => (
                <div key={feat} className="flex items-start gap-2.5 text-xs text-slate-200">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right Form Card */}
          <div className="lg:col-span-7 rounded-3xl bg-white text-slate-900 p-6 sm:p-8 shadow-2xl">
            <div className="flex rounded-2xl bg-slate-100 p-1 mb-6">
              <button
                type="button"
                onClick={() => setMode("REGISTER")}
                className={`flex-1 rounded-xl py-2.5 text-xs font-extrabold transition ${
                  mode === "REGISTER"
                    ? "bg-slate-900 text-white shadow"
                    : "text-slate-600"
                }`}
              >
                Register New Restaurant
              </button>
              <button
                type="button"
                onClick={() => setMode("LOGIN")}
                className={`flex-1 rounded-xl py-2.5 text-xs font-extrabold transition ${
                  mode === "LOGIN"
                    ? "bg-slate-900 text-white shadow"
                    : "text-slate-600"
                }`}
              >
                Existing Restaurant Login
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "REGISTER" ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Restaurant Name *
                      </label>
                      <div className="relative">
                        <Building2 className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                        <input
                          type="text"
                          required
                          value={name}
                          onChange={(e) => handleNameChange(e.target.value)}
                          placeholder="e.g. Mezban Express Dhanmondi"
                          className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm font-medium"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Custom QR URL Slug
                      </label>
                      <input
                        type="text"
                        value={slug}
                        onChange={(e) => setSlug(e.target.value)}
                        placeholder="mezban-express"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono bg-slate-50"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Restaurant Address *
                    </label>
                    <div className="relative">
                      <MapPin className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="House 14, Road 27, Dhanmondi, Dhaka"
                        className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Contact Phone *
                      </label>
                      <div className="relative">
                        <Phone className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                        <input
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="01711-000000"
                          className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Manager Email *
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="owner@restaurant.bd"
                          className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Dashboard Password * (min. 8 characters)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div>
                      <label className="block text-xs font-bold text-[#E2136E] mb-1">
                        bKash Merchant Wallet No
                      </label>
                      <div className="relative">
                        <Smartphone className="absolute left-3.5 top-3 h-4 w-4 text-[#E2136E]" />
                        <input
                          type="tel"
                          value={bkashNumber}
                          onChange={(e) => setBkashNumber(e.target.value)}
                          placeholder="017XXXXXXXX (Optional)"
                          className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#F7941D] mb-1">
                        Nagad Merchant Wallet No
                      </label>
                      <div className="relative">
                        <Smartphone className="absolute left-3.5 top-3 h-4 w-4 text-[#F7941D]" />
                        <input
                          type="tel"
                          value={nagadNumber}
                          onChange={(e) => setNagadNumber(e.target.value)}
                          placeholder="018XXXXXXXX (Optional)"
                          className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Short Tagline / Description
                    </label>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Authentic Bangladeshi cuisine & charcoal grills..."
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Registered Manager Email
                    </label>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@sultanslounge.bd"
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm"
                    />
                    <p className="mt-2 text-xs text-slate-500">
                      Demo: <strong>admin@sultanslounge.bd</strong> / <strong>demo1234</strong>{" "}
                      (after running <code>npm run db:seed</code>).
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-2xl bg-amber-500 hover:bg-amber-400 py-4 text-sm font-extrabold text-slate-950 shadow-xl transition flex items-center justify-center gap-2"
              >
                <Sparkles className="h-4 w-4" />
                <span>
                  {loading
                    ? "Setting up your Restaurant..."
                    : mode === "REGISTER"
                    ? "Create Restaurant & Generate Table QR Codes →"
                    : "Sign In to Restaurant Dashboard →"}
                </span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

