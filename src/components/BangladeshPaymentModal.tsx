"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  CheckCircle2,
  CreditCard,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
  Banknote,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { PaymentMethodType, Restaurant } from "@/lib/types";

interface BangladeshPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  method: PaymentMethodType;
  amountToPay: number;
  totalBill: number;
  splitCount: number;
  tipAmount: number;
  restaurant: Restaurant;
  tableNumber: string;
  /** Overrides "Table X" in the header, e.g. "Pickup order" for online orders. */
  contextLabel?: string;
  onConfirmPayment: (details: {
    paymentMethod: PaymentMethodType;
    customerPhone?: string;
    trxId?: string;
  }) => Promise<void>;
}

export default function BangladeshPaymentModal({
  isOpen,
  onClose,
  method,
  amountToPay,
  totalBill,
  splitCount,
  tipAmount,
  restaurant,
  tableNumber,
  contextLabel,
  onConfirmPayment,
}: BangladeshPaymentModalProps) {
  const orderLabel = contextLabel ?? `Table ${tableNumber}`;
  const [step, setStep] = useState<"ACCOUNT" | "OTP" | "PIN" | "PROCESSING">(
    "ACCOUNT"
  );
  const [phone, setPhone] = useState("01712345678");
  const [otp, setOtp] = useState("482910");
  const [pin, setPin] = useState("");
  const [cardHolder, setCardHolder] = useState("TANVIR AHMED");
  const [cardNumber, setCardNumber] = useState("4532 •••• •••• 8891");
  const [cardExpiry, setCardExpiry] = useState("08/29");
  const [cardCvv, setCardCvv] = useState("882");
  const [banglaQrDataUrl, setBanglaQrDataUrl] = useState<string>("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen) {
      setStep("ACCOUNT");
      setPin("");
      setError("");
      if (method === "BANGLA_QR") {
        const payload = JSON.stringify({
          standard: "BANGLA_QR_EMVCO_NPSB",
          merchant: restaurant.name,
          merchantId: restaurant.paymentConfig.banglaQrMerchantId,
          bank: restaurant.paymentConfig.banglaQrBankName,
          table: tableNumber,
          currency: "BDT",
          amount: amountToPay,
        });
        QRCode.toDataURL(payload, {
          width: 260,
          margin: 2,
          color: { dark: "#0f172a", light: "#ffffff" },
        })
          .then(setBanglaQrDataUrl)
          .catch(() => {});
      }
    }
  }, [isOpen, method, amountToPay, restaurant, tableNumber]);

  if (!isOpen) return null;

  const isMfs =
    method === "BKASH" ||
    method === "NAGAD" ||
    method === "ROCKET" ||
    method === "UPAY";

  const brandMeta: Record<
    PaymentMethodType,
    {
      title: string;
      subtitle: string;
      headerBg: string;
      accentBtn: string;
      merchantNo: string;
      badge: string;
    }
  > = {
    BKASH: {
      title: "bKash tokenized Checkout",
      subtitle: "Pay securely with your bKash Wallet",
      headerBg: "bg-[#E2136E]",
      accentBtn: "bg-[#E2136E] hover:bg-[#c80f60]",
      merchantNo: restaurant.paymentConfig.bkashMerchantNumber,
      badge: "bKash Payment",
    },
    NAGAD: {
      title: "Nagad Merchant Checkout",
      subtitle: "Fast & Secure Mobile Financial Service",
      headerBg: "bg-gradient-to-r from-[#F7941D] to-[#ED1C24]",
      accentBtn: "bg-[#F7941D] hover:bg-[#df8112]",
      merchantNo: restaurant.paymentConfig.nagadMerchantNumber,
      badge: "Nagad ডাক বিভাগের ডিজিটাল লেনদেন",
    },
    ROCKET: {
      title: "DBBL Rocket Mobile Banking",
      subtitle: "Dutch-Bangla Bank PLC Mobile Wallet",
      headerBg: "bg-[#8C3494]",
      accentBtn: "bg-[#8C3494] hover:bg-[#73287a]",
      merchantNo: restaurant.paymentConfig.rocketMerchantNumber,
      badge: "DBBL Rocket",
    },
    UPAY: {
      title: "Upay (উপায়) Digital Payment",
      subtitle: "UCB Fintech Company Limited",
      headerBg: "bg-[#0054A6]",
      accentBtn: "bg-[#0054A6] hover:bg-[#004182]",
      merchantNo: restaurant.paymentConfig.upayMerchantNumber,
      badge: "Upay Wallet",
    },
    BANGLA_QR: {
      title: "Bangla QR (বাংলা কিউআর)",
      subtitle: "Bangladesh Bank National Interoperable QR",
      headerBg: "bg-emerald-700",
      accentBtn: "bg-emerald-600 hover:bg-emerald-700",
      merchantNo: restaurant.paymentConfig.banglaQrMerchantId,
      badge: "NPSB Bangla QR",
    },
    SSLCOMMERZ_CARD: {
      title: "SSLCommerz Secure Gateway",
      subtitle: "Visa • Mastercard • AMEX • DBBL Nexus",
      headerBg: "bg-blue-900",
      accentBtn: "bg-blue-700 hover:bg-blue-800",
      merchantNo: restaurant.paymentConfig.sslcommerzStoreId,
      badge: "SSLCommerz Verified",
    },
    DIGITAL_WALLET: {
      title: "Digital Wallet / Tap & Pay",
      subtitle: "Apple Pay • Google Pay • NexusPay • CellFin",
      headerBg: "bg-slate-900",
      accentBtn: "bg-slate-900 hover:bg-slate-800",
      merchantNo: restaurant.paymentConfig.sslcommerzStoreId,
      badge: "Instant Digital Wallet",
    },
    CASH: {
      title: "Pay Cash at Table / Counter",
      subtitle: "Our waiter will bring your printed receipt & collect cash",
      headerBg: "bg-amber-600",
      accentBtn: "bg-amber-600 hover:bg-amber-700",
      merchantNo: "Cash Counter",
      badge: "Cash Settlement",
    },
  };

  const currentBrand = brandMeta[method];

  const handleMfsNext = async () => {
    setError("");
    if (step === "ACCOUNT") {
      if (!phone || phone.trim().length < 11) {
        setError("Please enter a valid 11-digit Bangladeshi mobile number (01XXXXXXXXX)");
        return;
      }
      setStep("OTP");
      return;
    }
    if (step === "OTP") {
      if (!otp || otp.trim().length < 4) {
        setError("Please enter the verification code");
        return;
      }
      setStep("PIN");
      return;
    }
    if (step === "PIN") {
      if (!pin || pin.trim().length < 4) {
        setError("Please enter your 4 or 5 digit secret PIN");
        return;
      }
      setStep("PROCESSING");
      await onConfirmPayment({
        paymentMethod: method,
        customerPhone: phone,
      });
    }
  };

  const handleDirectComplete = async () => {
    setStep("PROCESSING");
    await onConfirmPayment({
      paymentMethod: method,
      customerPhone: phone,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
        {/* Brand Header */}
        <div className={`${currentBrand.headerBg} p-5 text-white relative`}>
          <button
            onClick={onClose}
            className="absolute right-4 top-4 rounded-full bg-white/20 p-1.5 text-white hover:bg-white/30 transition"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-90">
            <ShieldCheck className="h-4 w-4" />
            <span>{currentBrand.badge}</span>
          </div>
          <h3 className="mt-1 text-xl font-bold">{currentBrand.title}</h3>
          <p className="text-xs text-white/85">{currentBrand.subtitle}</p>

          {/* Merchant & Amount Strip */}
          <div className="mt-4 flex items-center justify-between rounded-2xl bg-black/20 px-4 py-3 backdrop-blur-md">
            <div>
              <p className="text-xs text-white/80 font-medium">{restaurant.name}</p>
              <p className="text-[11px] text-white/70">
                {orderLabel} • Merchant: {currentBrand.merchantNo}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-white/75">Payable Now</p>
              <p className="text-xl font-extrabold">৳{amountToPay.toLocaleString()}</p>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-6">
          {splitCount > 1 && (
            <div className="mb-4 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 flex items-center justify-between">
              <span>
                Splitting Total Bill (৳{totalBill}) among{" "}
                <strong>{splitCount} guests</strong>
              </span>
              <span className="font-bold">৳{amountToPay}/person</span>
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {step === "PROCESSING" ? (
            <div className="py-10 text-center">
              <Loader2 className="mx-auto h-12 w-12 animate-spin text-emerald-600" />
              <h4 className="mt-4 text-lg font-bold text-slate-900">
                Verifying Transaction...
              </h4>
              <p className="mt-1 text-xs text-slate-500">
                Connecting with {currentBrand.title} & updating {orderLabel} bill
              </p>
            </div>
          ) : isMfs ? (
            /* bKash / Nagad / Rocket / Upay 3-Step Authentic Screen */
            <div className="space-y-4">
              {/* Step Indicator */}
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400 border-b pb-3">
                <span className={step === "ACCOUNT" ? "text-slate-900 font-bold" : "text-emerald-600"}>
                  1. Wallet No
                </span>
                <span>→</span>
                <span className={step === "OTP" ? "text-slate-900 font-bold" : step === "PIN" ? "text-emerald-600" : ""}>
                  2. OTP Code
                </span>
                <span>→</span>
                <span className={step === "PIN" ? "text-slate-900 font-bold" : ""}>
                  3. Confirm PIN
                </span>
              </div>

              {step === "ACCOUNT" && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-2">
                    Your {method} Account Number
                  </label>
                  <div className="relative">
                    <Smartphone className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full rounded-xl border border-slate-300 pl-11 pr-4 py-3 text-base font-semibold text-slate-900 focus:border-pink-600 focus:outline-none"
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-slate-500">
                    By proceeding, you agree to receive a 6-digit OTP to authorize ৳
                    {amountToPay} to {restaurant.name}.
                  </p>
                </div>
              )}

              {step === "OTP" && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-2">
                    Enter 6-Digit Verification OTP sent to {phone}
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="482910"
                    className="w-full rounded-xl border border-slate-300 px-4 py-3 text-center text-xl font-bold tracking-[0.4em] text-slate-900 focus:border-pink-600 focus:outline-none"
                  />
                  <p className="mt-2 text-center text-[11px] text-emerald-700 font-medium">
                    Demo OTP pre-filled (482910) — Click Confirm OTP
                  </p>
                </div>
              )}

              {step === "PIN" && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-2">
                    Enter Your {method} Secret PIN
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
                    <input
                      type="password"
                      maxLength={5}
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      placeholder="•••••"
                      autoFocus
                      className="w-full rounded-xl border border-slate-300 pl-11 pr-4 py-3 text-center text-xl font-bold tracking-[0.5em] text-slate-900 focus:border-pink-600 focus:outline-none"
                    />
                  </div>
                  <p className="mt-2 text-center text-[11px] text-slate-500">
                    Enter any 4 or 5 digits (e.g. 12345) to complete sandbox payment
                  </p>
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-1/3 rounded-xl border border-slate-300 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleMfsNext}
                  className={`w-2/3 rounded-xl ${currentBrand.accentBtn} py-3 text-sm font-bold text-white shadow-lg transition flex items-center justify-center gap-2`}
                >
                  <span>
                    {step === "ACCOUNT"
                      ? "Send OTP"
                      : step === "OTP"
                      ? "Verify OTP"
                      : `Confirm ৳${amountToPay}`}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : method === "BANGLA_QR" ? (
            /* Bangla QR National Interoperable QR Code View */
            <div className="text-center space-y-4">
              <div className="mx-auto inline-block rounded-2xl border-2 border-emerald-600 p-3 bg-white shadow-md">
                {banglaQrDataUrl ? (
                  <img
                    src={banglaQrDataUrl}
                    alt="Bangla QR Code"
                    className="h-52 w-52 mx-auto"
                  />
                ) : (
                  <div className="h-52 w-52 flex items-center justify-center">
                    <QrCode className="h-12 w-12 text-slate-300 animate-pulse" />
                  </div>
                )}
                <div className="mt-2 border-t pt-2 text-[11px] font-bold text-emerald-800">
                  SCAN WITH ANY BANGLA QR APP
                </div>
              </div>

              <div className="flex flex-wrap justify-center gap-1.5 text-[11px] font-medium text-slate-600">
                <span className="rounded-full bg-slate-100 px-2.5 py-1">Citytouch</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1">BRAC Astha</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1">EBL Skybanking</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1">CellFin</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1">bKash / Nagad QR</span>
              </div>

              <button
                type="button"
                onClick={handleDirectComplete}
                className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 py-3.5 text-sm font-bold text-white shadow-lg transition flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>I Have Scanned & Paid ৳{amountToPay}</span>
              </button>
            </div>
          ) : method === "SSLCOMMERZ_CARD" || method === "DIGITAL_WALLET" ? (
            /* SSLCommerz Card & Digital Wallet Checkout */
            <div className="space-y-3.5">
              <div className="flex items-center gap-2 pb-1">
                <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-800 border border-blue-200">
                  VISA
                </span>
                <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 border border-amber-200">
                  Mastercard
                </span>
                <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800 border border-emerald-200">
                  DBBL Nexus
                </span>
                <span className="rounded bg-purple-50 px-2 py-0.5 text-[11px] font-bold text-purple-800 border border-purple-200">
                  AMEX
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Cardholder Name
                </label>
                <input
                  type="text"
                  value={cardHolder}
                  onChange={(e) => setCardHolder(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-medium text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Card Number
                </label>
                <div className="relative">
                  <CreditCard className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm font-medium text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Expiry (MM/YY)
                  </label>
                  <input
                    type="text"
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-medium text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    CVV / CVC
                  </label>
                  <input
                    type="password"
                    maxLength={4}
                    value={cardCvv}
                    onChange={(e) => setCardCvv(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-medium text-slate-900"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleDirectComplete}
                className={`mt-2 w-full rounded-xl ${currentBrand.accentBtn} py-3.5 text-sm font-bold text-white shadow-lg transition flex items-center justify-center gap-2`}
              >
                <Lock className="h-4 w-4" />
                <span>Pay ৳{amountToPay} via SSLCommerz</span>
              </button>
            </div>
          ) : (
            /* Cash at Table / Counter */
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                <Banknote className="h-8 w-8" />
              </div>
              <div>
                <h4 className="text-base font-bold text-slate-900">
                  Pay ৳{amountToPay} in Cash at Table {tableNumber}
                </h4>
                <p className="mt-1 text-xs text-slate-600">
                  Confirming below will immediately alert your waiter to bring the final bill
                  folder and collect cash at your table.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDirectComplete}
                className="w-full rounded-xl bg-amber-600 hover:bg-amber-700 py-3.5 text-sm font-bold text-white shadow-lg transition"
              >
                Confirm Cash Payment (৳{amountToPay})
              </button>
            </div>
          )}

          {tipAmount > 0 && (
            <p className="mt-3 text-center text-[11px] text-slate-400">
              Includes ৳{tipAmount} staff tip • 100% encrypted transaction
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

