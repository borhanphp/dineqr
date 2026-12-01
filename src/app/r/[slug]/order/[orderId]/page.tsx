"use client";

import React, { Suspense, useCallback, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Bike,
  CheckCircle2,
  ChefHat,
  Clock,
  Hourglass,
  MapPin,
  PackageCheck,
  Phone,
  Printer,
  RefreshCw,
  Store,
  XCircle,
} from "lucide-react";
import { OnlineOrder } from "@/lib/types";
import { usePolling } from "@/lib/use-polling";

interface RestaurantInfo {
  name: string;
  slug: string;
  phone?: string | null;
  address?: string | null;
  vatPercentage: number;
}

const taka = (n: number) => `৳${Math.round(n).toLocaleString()}`;

const FINAL_STATUSES = ["COMPLETED", "REJECTED", "CANCELLED"];

const STATUS_LABELS: Record<OnlineOrder["status"], string> = {
  PENDING: "Awaiting confirmation",
  PREPARING: "Preparing",
  READY: "Ready",
  OUT_FOR_DELIVERY: "Out for delivery",
  COMPLETED: "Completed",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

function statusCopy(order: OnlineOrder): { title: string; detail: string } {
  const delivery = order.fulfillmentType === "DELIVERY";
  switch (order.status) {
    case "PENDING":
      return {
        title: "Waiting for the restaurant to confirm",
        detail: "Your order has been sent. This usually takes a minute or two.",
      };
    case "PREPARING":
      return { title: "Your food is being prepared", detail: "The kitchen has accepted your order." };
    case "READY":
      return delivery
        ? { title: "Packed and waiting for the rider", detail: "It will be on its way shortly." }
        : { title: "Ready for pickup!", detail: "Show your order number at the counter." };
    case "OUT_FOR_DELIVERY":
      return { title: "On the way to you", detail: "Please keep your phone nearby for the rider." };
    case "COMPLETED":
      return delivery
        ? { title: "Delivered. Enjoy your meal!", detail: "Thank you for ordering." }
        : { title: "Picked up. Enjoy your meal!", detail: "Thank you for ordering." };
    case "REJECTED":
      return {
        title: "The restaurant couldn't take this order",
        detail: order.rejectionReason || "Please call the restaurant or try again later.",
      };
    case "CANCELLED":
      return {
        title: "This order was cancelled",
        detail: order.rejectionReason || "No food will be prepared for it.",
      };
  }
}

function TrackOrderContent() {
  const params = useParams<{ slug: string; orderId: string }>();
  const slug = params?.slug || "";
  const orderId = params?.orderId || "";
  const token = useSearchParams().get("t") || "";

  const [order, setOrder] = useState<OnlineOrder | null>(null);
  const [restaurant, setRestaurant] = useState<RestaurantInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchOrder = useCallback(async () => {
    // Nothing changes once an order is finished, so stop asking the server.
    if (order && FINAL_STATUSES.includes(order.status)) return;
    try {
      const res = await fetch(
        `/api/online-orders/track?id=${encodeURIComponent(orderId)}&t=${encodeURIComponent(token)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Order not found");
        return;
      }
      setError(null);
      setOrder(data.order);
      setRestaurant(data.restaurant);
    } catch {
      // transient network error; the next poll will retry
    } finally {
      setLoading(false);
    }
  }, [orderId, token, order]);

  usePolling(fetchOrder, 5000);

  const handleCancel = async () => {
    setCancelling(true);
    setActionError(null);
    try {
      const res = await fetch("/api/online-orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, token }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setOrder(data.order);
      } else {
        setActionError(data.error || "Could not cancel the order.");
        await fetchOrder();
      }
    } finally {
      setCancelling(false);
      setConfirmCancel(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-white p-6">
        <RefreshCw className="h-12 w-12 text-amber-400 animate-spin" />
        <h2 className="mt-4 text-lg font-bold">Loading your order...</h2>
      </div>
    );
  }

  if (!order || !restaurant) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Order Not Found</h1>
        <p className="mt-2 max-w-sm text-sm text-slate-600">{error}</p>
        <Link
          href={`/r/${encodeURIComponent(slug)}/order`}
          className="mt-5 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Back to Menu
        </Link>
      </div>
    );
  }

  const delivery = order.fulfillmentType === "DELIVERY";
  const failed = order.status === "REJECTED" || order.status === "CANCELLED";
  const copy = statusCopy(order);

  const steps = delivery
    ? [
        { key: "PENDING", label: "Placed", icon: Hourglass },
        { key: "PREPARING", label: "Cooking", icon: ChefHat },
        { key: "READY", label: "Packed", icon: PackageCheck },
        { key: "OUT_FOR_DELIVERY", label: "On the way", icon: Bike },
        { key: "COMPLETED", label: "Delivered", icon: CheckCircle2 },
      ]
    : [
        { key: "PENDING", label: "Placed", icon: Hourglass },
        { key: "PREPARING", label: "Cooking", icon: ChefHat },
        { key: "READY", label: "Ready", icon: Store },
        { key: "COMPLETED", label: "Picked up", icon: CheckCircle2 },
      ];
  const currentIdx = steps.findIndex((s) => s.key === order.status);

  const etaText = order.estimatedReadyAt
    ? new Date(order.estimatedReadyAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    : null;

  return (
    <div className="min-h-screen bg-slate-100 pb-16 print:min-h-0 print:bg-white print:pb-0">
      {/* Zero page margin stops the browser printing its own header/footer (date,
          title and the page URL, which carries the secret tracking token). The
          receipt adds its own top padding instead. Scoped to this page only. */}
      <style>{"@media print { @page { margin: 0; } }"}</style>
      <header className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white shadow-lg no-print">
        <div className="mx-auto max-w-xl px-4 pt-4 pb-6">
          <Link
            href={`/r/${encodeURIComponent(slug)}/order`}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-white/20 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{restaurant.name}</span>
          </Link>
          <div className="mt-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                {delivery ? "Delivery" : "Pickup"} order
              </p>
              <h1 className="text-3xl font-extrabold tracking-tight">{order.orderNumber}</h1>
            </div>
            {!FINAL_STATUSES.includes(order.status) && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 -mt-3 space-y-4 print:mt-0 print:max-w-md print:px-0 print:pt-[12mm] print:space-y-0">
        {/* Receipt header (print only) */}
        <div className="hidden print:block text-center text-xs text-slate-700">
          <p className="text-lg font-extrabold text-slate-900">{restaurant.name}</p>
          {restaurant.address && <p>{restaurant.address}</p>}
          {restaurant.phone && <p>Phone: {restaurant.phone}</p>}
          <div className="my-3 border-t border-dashed border-slate-400" />
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            {delivery ? "Delivery" : "Pickup"} order
          </p>
          <p className="text-2xl font-extrabold tracking-tight text-slate-900">{order.orderNumber}</p>
          <p className="mt-0.5 font-semibold">Status: {STATUS_LABELS[order.status]}</p>
          <div className="mt-3 space-y-0.5 text-left">
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Customer</span>
              <span className="font-semibold text-slate-900">{order.customerName}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Phone</span>
              <span className="text-slate-900">{order.customerPhone}</span>
            </div>
            {delivery && order.deliveryAddress && (
              <div className="flex justify-between gap-4">
                <span className="shrink-0 text-slate-500">Deliver to</span>
                <span className="text-right text-slate-900">{order.deliveryAddress}</span>
              </div>
            )}
            {delivery && order.deliveryNote && (
              <div className="flex justify-between gap-4">
                <span className="shrink-0 text-slate-500">Note</span>
                <span className="text-right text-slate-900">{order.deliveryNote}</span>
              </div>
            )}
          </div>
          <div className="mt-3 border-t border-dashed border-slate-400" />
        </div>

        {/* Status card */}
        <section
          className={`print:hidden rounded-3xl bg-white p-5 shadow-sm border-2 ${
            failed ? "border-red-300" : order.status === "COMPLETED" ? "border-emerald-400" : "border-amber-300"
          }`}
          aria-live="polite"
        >
          <div className="flex items-start gap-3">
            {failed ? (
              <XCircle className="h-8 w-8 shrink-0 text-red-500" />
            ) : order.status === "COMPLETED" ? (
              <CheckCircle2 className="h-8 w-8 shrink-0 text-emerald-500" />
            ) : (
              <Clock className="h-8 w-8 shrink-0 text-amber-500" />
            )}
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">{copy.title}</h2>
              <p className="text-xs text-slate-500">{copy.detail}</p>
              {etaText && !FINAL_STATUSES.includes(order.status) && (
                <p className="mt-1.5 text-sm font-bold text-slate-900">
                  {delivery ? "Estimated arrival" : "Estimated ready"}: {etaText}
                </p>
              )}
            </div>
          </div>

          {!failed && (
            <ol className="mt-5 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
              {steps.map((s, idx) => {
                const done = idx <= currentIdx;
                const Icon = s.icon;
                return (
                  <li key={s.key} className="text-center">
                    <div className={`h-1.5 rounded-full ${done ? "bg-emerald-500" : "bg-slate-200"}`} />
                    <Icon className={`mx-auto mt-2 h-4 w-4 ${done ? "text-emerald-600" : "text-slate-300"}`} />
                    <span className={`mt-0.5 block text-[10px] font-semibold ${done ? "text-emerald-700" : "text-slate-400"}`}>
                      {s.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}

          {failed && order.paymentStatus === "PAID" && (
            <p className="mt-3 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
              You paid {taka(order.totalAmount)} online. The restaurant will refund it to your{" "}
              {order.paymentMethod.replace("_", " ")} account. Call them if you have questions.
            </p>
          )}

          {order.status === "PENDING" && (
            <div className="mt-4 border-t pt-3 no-print">
              {!confirmCancel ? (
                <button
                  onClick={() => setConfirmCancel(true)}
                  className="text-xs font-bold text-red-600 hover:text-red-700"
                >
                  Cancel this order
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-700">Cancel {order.orderNumber}?</span>
                  <button
                    onClick={handleCancel}
                    disabled={cancelling}
                    className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                  >
                    {cancelling ? "Cancelling..." : "Yes, cancel"}
                  </button>
                  <button
                    onClick={() => setConfirmCancel(false)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700"
                  >
                    Keep order
                  </button>
                </div>
              )}
            </div>
          )}
          {actionError && <p className="mt-2 text-xs font-semibold text-red-600">{actionError}</p>}
        </section>

        {/* Where */}
        <section className="print:hidden rounded-3xl bg-white p-5 shadow-sm border border-slate-200 text-xs space-y-2">
          {delivery ? (
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              <div>
                <p className="font-bold text-slate-900">Delivering to {order.customerName}</p>
                <p className="text-slate-600">{order.deliveryAddress}</p>
                {order.deliveryNote && <p className="text-slate-500">Note: {order.deliveryNote}</p>}
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2">
              <Store className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              <div>
                <p className="font-bold text-slate-900">Pick up from {restaurant.name}</p>
                {restaurant.address && <p className="text-slate-600">{restaurant.address}</p>}
              </div>
            </div>
          )}
          {restaurant.phone && (
            <a
              href={`tel:${restaurant.phone}`}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2 font-bold text-white hover:bg-slate-800 no-print"
            >
              <Phone className="h-3.5 w-3.5 text-amber-400" />
              Call restaurant: {restaurant.phone}
            </a>
          )}
        </section>

        {/* Receipt */}
        <section className="rounded-3xl bg-white p-5 shadow-sm border border-slate-200 print:rounded-none print:border-0 print:p-0 print:pt-3 print:shadow-none">
          <h3 className="text-sm font-extrabold text-slate-900">Order summary</h3>
          <div className="mt-2 divide-y divide-slate-100 text-xs">
            {order.items.map((it) => (
              <div key={it.id} className="flex items-center justify-between py-2">
                <span>
                  <span className="font-bold text-slate-900">
                    {it.quantity}x {it.name}
                  </span>
                  {it.spiceLevel && (
                    <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                      {it.spiceLevel}
                    </span>
                  )}
                </span>
                <span className="font-bold text-slate-800">{taka(it.price * it.quantity)}</span>
              </div>
            ))}
          </div>
          {order.specialNote && (
            <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
              Kitchen note: &quot;{order.specialNote}&quot;
            </p>
          )}
          <div className="mt-3 rounded-2xl bg-slate-50 p-3.5 space-y-1.5 text-xs border border-slate-200/80 print:rounded-none print:border-0 print:border-t print:border-dashed print:border-slate-400 print:bg-transparent print:px-0">
            <div className="flex justify-between text-slate-600">
              <span>Food Subtotal</span>
              <span className="font-semibold">{taka(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>VAT ({restaurant.vatPercentage}%)</span>
              <span className="font-semibold">{taka(order.vatAmount)}</span>
            </div>
            {delivery && (
              <div className="flex justify-between text-slate-600">
                <span>Delivery Fee</span>
                <span className="font-semibold">{order.deliveryFee === 0 ? "FREE" : taka(order.deliveryFee)}</span>
              </div>
            )}
            <div className="border-t pt-1.5 flex justify-between text-base font-extrabold text-slate-900">
              <span>Total</span>
              <span>{taka(order.totalAmount)}</span>
            </div>
            <div className="flex justify-between pt-1">
              <span className="text-slate-500">Payment</span>
              <span className={`font-bold ${order.paymentStatus === "PAID" ? "text-emerald-700" : "text-amber-700"}`}>
                {order.paymentStatus === "PAID"
                  ? `Paid via ${order.paymentMethod.replace("_", " ")}`
                  : delivery
                  ? "Cash on delivery"
                  : "Pay at counter"}
              </span>
            </div>
            {order.paymentTrxId && (
              <div className="flex justify-between">
                <span className="text-slate-500">Transaction ID</span>
                <span className="font-mono font-bold text-slate-900">{order.paymentTrxId}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-500">Placed</span>
              <span className="text-slate-800">{new Date(order.createdAt).toLocaleString()}</span>
            </div>
          </div>
          <div className="mt-4 flex gap-3 no-print">
            <button
              onClick={() => window.print()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" />
              Print receipt
            </button>
            <Link
              href={`/r/${encodeURIComponent(slug)}/order`}
              className="flex-1 rounded-xl bg-slate-900 py-2.5 text-center text-xs font-bold text-white hover:bg-slate-800"
            >
              Order again
            </Link>
          </div>
        </section>

        {/* Receipt footer (print only) */}
        <div className="hidden print:block pt-4 text-center text-[11px] text-slate-500">
          <div className="mb-3 border-t border-dashed border-slate-400" />
          <p className="font-semibold text-slate-700">Thank you for ordering from {restaurant.name}!</p>
          <p>Printed {new Date().toLocaleString()}</p>
        </div>

        <p className="text-center text-[11px] text-slate-500 no-print">
          Keep this page link to check your order later. It is saved on this device too.
        </p>
      </main>
    </div>
  );
}

export default function TrackOnlineOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
          Loading your order...
        </div>
      }
    >
      <TrackOrderContent />
    </Suspense>
  );
}
