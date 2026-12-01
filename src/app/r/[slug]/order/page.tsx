"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Bike,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  MapPin,
  Minus,
  Phone,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  X,
  AlertTriangle,
} from "lucide-react";
import {
  Category,
  FulfillmentType,
  MenuItem,
  PaymentGatewayConfig,
  PaymentMethodType,
  Restaurant,
} from "@/lib/types";
import BangladeshPaymentModal from "@/components/BangladeshPaymentModal";
import {
  SavedOnlineOrder,
  loadCustomerDetails,
  loadSavedOrders,
  saveCustomerDetails,
  saveOrder,
  trackingPath,
} from "@/lib/online-order-storage";

interface CartItem {
  menuItem: MenuItem;
  quantity: number;
  spiceLevel: string;
}

const ONLINE_METHODS: {
  id: PaymentMethodType;
  label: string;
  sub: string;
  flag: keyof PaymentGatewayConfig;
  dot: string;
}[] = [
  { id: "BKASH", label: "bKash", sub: "বিকাশ", flag: "bkashEnabled", dot: "bg-[#E2136E]" },
  { id: "NAGAD", label: "Nagad", sub: "নগদ", flag: "nagadEnabled", dot: "bg-[#F7941D]" },
  { id: "BANGLA_QR", label: "Bangla QR", sub: "বাংলা কিউআর", flag: "banglaQrEnabled", dot: "bg-emerald-600" },
  { id: "ROCKET", label: "Rocket", sub: "ডাচ-বাংলা", flag: "rocketEnabled", dot: "bg-[#8C3494]" },
  { id: "UPAY", label: "Upay", sub: "উপায়", flag: "upayEnabled", dot: "bg-[#0054A6]" },
  { id: "SSLCOMMERZ_CARD", label: "Card", sub: "Visa / Master", flag: "sslcommerzEnabled", dot: "bg-blue-700" },
];

const taka = (n: number) => `৳${Math.round(n).toLocaleString()}`;

export default function OnlineOrderPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "";
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [acceptingOrders, setAcceptingOrders] = useState(false);

  const [fulfillment, setFulfillment] = useState<FulfillmentType>("PICKUP");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyPopular, setOnlyPopular] = useState(false);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryNote, setDeliveryNote] = useState("");
  const [specialNote, setSpecialNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>("CASH");
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [recentOrders, setRecentOrders] = useState<SavedOnlineOrder[]>([]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const fetchStorefront = useCallback(async () => {
    try {
      const res = await fetch(`/api/storefront?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setLoadError(data.error || "Restaurant not found");
        return;
      }
      setLoadError(null);
      setRestaurant(data.restaurant);
      setCategories(data.categories || []);
      setMenuItems(data.menuItems || []);
      setAcceptingOrders(!!data.acceptingOrders);
      // Default to whichever option the restaurant actually offers.
      if (!data.restaurant.pickupEnabled && data.restaurant.deliveryEnabled) {
        setFulfillment("DELIVERY");
      }
    } catch {
      setLoadError("Could not load the menu. Please check your connection.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    fetchStorefront();
    const saved = loadCustomerDetails();
    setCustomerName(saved.name);
    setCustomerPhone(saved.phone);
    setDeliveryAddress(saved.address);
    setRecentOrders(loadSavedOrders(slug).slice(0, 3));
  }, [fetchStorefront, slug]);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (selectedCategory !== "ALL" && item.categoryId !== selectedCategory) return false;
      if (onlyPopular && !item.isPopular) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [menuItems, selectedCategory, onlyPopular, searchQuery]);

  const addToCart = (item: MenuItem) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.menuItem.id === item.id && c.spiceLevel === "Medium");
      if (idx > -1) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [...prev, { menuItem: item, quantity: 1, spiceLevel: "Medium" }];
    });
    showToast(`Added ${item.name}`);
  };

  const updateCartQty = (idx: number, delta: number) => {
    setCart((prev) => {
      const next = [...prev];
      const qty = next[idx].quantity + delta;
      if (qty <= 0) next.splice(idx, 1);
      else next[idx] = { ...next[idx], quantity: qty };
      return next;
    });
  };

  const updateCartSpice = (idx: number, spiceLevel: string) => {
    setCart((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], spiceLevel };
      return next;
    });
  };

  // Preview only: the server recalculates every amount from the database.
  const cartCount = cart.reduce((s, c) => s + c.quantity, 0);
  const subtotal = cart.reduce((s, c) => s + c.menuItem.price * c.quantity, 0);
  const isDelivery = fulfillment === "DELIVERY";
  const vatAmount = restaurant ? Math.round((subtotal * restaurant.vatPercentage) / 100) : 0;
  const freeDelivery =
    !!restaurant && restaurant.freeDeliveryAbove > 0 && subtotal >= restaurant.freeDeliveryAbove;
  const deliveryFee = isDelivery && restaurant && !freeDelivery ? Math.round(restaurant.deliveryFee) : 0;
  const total = subtotal + vatAmount + deliveryFee;
  const belowMinimum = isDelivery && !!restaurant && subtotal < restaurant.deliveryMinOrder;

  const enabledOnlineMethods = restaurant
    ? ONLINE_METHODS.filter((m) => restaurant.paymentConfig?.[m.flag] !== false)
    : [];
  const cashEnabled = restaurant?.paymentConfig?.cashEnabled !== false;

  // Keep the chosen payment method valid when the restaurant's settings arrive.
  useEffect(() => {
    if (!restaurant) return;
    if (paymentMethod === "CASH" && !cashEnabled && enabledOnlineMethods[0]) {
      setPaymentMethod(enabledOnlineMethods[0].id);
    }
  }, [restaurant, cashEnabled, enabledOnlineMethods, paymentMethod]);

  const validateCheckout = (): string | null => {
    if (!acceptingOrders) return "This restaurant is not taking online orders right now.";
    if (cart.length === 0) return "Your cart is empty.";
    if (customerName.trim().length < 2) return "Please enter your name.";
    if (!/^[+\d][\d\s-]{5,19}$/.test(customerPhone.trim())) {
      return "Please enter a valid phone number so the restaurant can reach you.";
    }
    if (isDelivery && deliveryAddress.trim().length < 8) {
      return "Please enter your full delivery address (house, road, area).";
    }
    if (belowMinimum && restaurant) {
      return `Minimum order for delivery is ${taka(restaurant.deliveryMinOrder)}.`;
    }
    return null;
  };

  const submitOrder = async (method: PaymentMethodType) => {
    setSubmitting(true);
    setFormError(null);
    try {
      const res = await fetch("/api/online-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          fulfillmentType: fulfillment,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          deliveryAddress: isDelivery ? deliveryAddress.trim() : undefined,
          deliveryNote: isDelivery ? deliveryNote.trim() || undefined : undefined,
          specialNote: specialNote.trim() || undefined,
          paymentMethod: method,
          // Only ids and quantities: the server looks up names and prices.
          items: cart.map((c) => ({
            menuItemId: c.menuItem.id,
            quantity: c.quantity,
            spiceLevel: c.spiceLevel,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setIsPaymentModalOpen(false);
        setFormError(data.error || "Could not place your order. Please try again.");
        if (res.status === 409) fetchStorefront();
        return;
      }
      const order = data.order;
      saveCustomerDetails({
        name: customerName.trim(),
        phone: customerPhone.trim(),
        address: isDelivery ? deliveryAddress.trim() : deliveryAddress,
      });
      saveOrder(slug, {
        id: order.id,
        token: order.trackingToken,
        orderNumber: order.orderNumber,
        fulfillmentType: order.fulfillmentType,
        totalAmount: order.totalAmount,
        createdAt: order.createdAt,
      });
      router.push(trackingPath(slug, order.id, order.trackingToken));
    } catch {
      setIsPaymentModalOpen(false);
      setFormError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePlaceOrder = () => {
    const problem = validateCheckout();
    if (problem) {
      setFormError(problem);
      return;
    }
    if (paymentMethod === "CASH") {
      submitOrder("CASH");
    } else {
      setIsPaymentModalOpen(true);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-white p-6">
        <ShoppingBag className="h-14 w-14 text-amber-400 animate-bounce" />
        <h2 className="mt-4 text-xl font-bold">Loading menu...</h2>
      </div>
    );
  }

  if (!restaurant || loadError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Restaurant Not Found</h1>
        <p className="mt-2 text-sm text-slate-600">{loadError}</p>
        <Link href="/" className="mt-5 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white">
          Back to Home
        </Link>
      </div>
    );
  }

  const fulfillmentOptions = [
    restaurant.pickupEnabled && {
      id: "PICKUP" as const,
      label: "Pickup",
      sub: `Ready in ~${restaurant.pickupEtaMinutes} min`,
      icon: Store,
    },
    restaurant.deliveryEnabled && {
      id: "DELIVERY" as const,
      label: "Delivery",
      sub: `~${restaurant.deliveryEtaMinutes} min • ${
        restaurant.deliveryFee > 0 ? `${taka(restaurant.deliveryFee)} fee` : "Free"
      }`,
      icon: Bike,
    },
  ].filter(Boolean) as { id: FulfillmentType; label: string; sub: string; icon: typeof Store }[];

  const fulfillmentToggle = (dark: boolean) =>
    fulfillmentOptions.length > 0 && (
      <div
        className={`grid gap-2 rounded-2xl p-1.5 ${
          fulfillmentOptions.length === 2 ? "grid-cols-2" : "grid-cols-1"
        } ${dark ? "bg-slate-950/60 border border-white/10" : "bg-slate-100"}`}
      >
        {fulfillmentOptions.map((opt) => {
          const Icon = opt.icon;
          const active = fulfillment === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFulfillment(opt.id)}
              aria-pressed={active}
              className={`flex items-center justify-center gap-2 rounded-xl px-2 py-2.5 transition ${
                active
                  ? "bg-amber-500 text-slate-950 shadow"
                  : dark
                  ? "text-slate-300 hover:text-white"
                  : "text-slate-600 hover:bg-white"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="text-left leading-tight">
                <span className="block text-xs font-extrabold">{opt.label}</span>
                <span className="block text-[10px] font-semibold opacity-80">{opt.sub}</span>
              </span>
            </button>
          );
        })}
      </div>
    );

  return (
    <div className="min-h-screen bg-slate-100 pb-28">
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-2xl border border-slate-700">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <header className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white shadow-lg">
        <div className="mx-auto max-w-2xl px-4 pt-4 pb-5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-white/20 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Home</span>
          </Link>

          <div className="mt-4">
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>ORDER ONLINE • PICKUP{restaurant.deliveryEnabled ? " & DELIVERY" : ""}</span>
            </div>
            <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight">{restaurant.name}</h1>
            {restaurant.description && (
              <p className="mt-1 text-xs text-slate-300 line-clamp-2">{restaurant.description}</p>
            )}
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-300">
              {restaurant.address && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-amber-400" />
                  {restaurant.address}
                </span>
              )}
              {restaurant.phone && (
                <a href={`tel:${restaurant.phone}`} className="inline-flex items-center gap-1 hover:text-white">
                  <Phone className="h-3 w-3 text-amber-400" />
                  {restaurant.phone}
                </a>
              )}
            </div>
          </div>

          <div className="mt-4">{fulfillmentToggle(true)}</div>

          {isDelivery && (restaurant.deliveryAreaNote || restaurant.deliveryMinOrder > 0 || restaurant.freeDeliveryAbove > 0) && (
            <div className="mt-3 rounded-xl bg-white/10 px-3 py-2 text-[11px] text-slate-200 space-y-0.5">
              {restaurant.deliveryAreaNote && (
                <p className="flex items-start gap-1.5">
                  <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" />
                  {restaurant.deliveryAreaNote}
                </p>
              )}
              {restaurant.deliveryMinOrder > 0 && <p>Minimum order {taka(restaurant.deliveryMinOrder)}</p>}
              {restaurant.freeDeliveryAbove > 0 && (
                <p className="font-bold text-emerald-300">
                  Free delivery on orders over {taka(restaurant.freeDeliveryAbove)}
                </p>
              )}
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-5 space-y-4">
        {!acceptingOrders && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="text-sm font-bold">Online ordering is closed right now</p>
              <p className="text-xs">
                You can browse the menu.{" "}
                {restaurant.phone ? <>Call {restaurant.phone} to order.</> : "Please check back later."}
              </p>
            </div>
          </div>
        )}

        {recentOrders.length > 0 && (
          <div className="rounded-2xl bg-white border border-slate-200 p-3 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              Your recent orders
            </p>
            <div className="flex flex-wrap gap-2">
              {recentOrders.map((o) => (
                <Link
                  key={o.id}
                  href={trackingPath(slug, o.id, o.token)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
                >
                  <Receipt className="h-3.5 w-3.5 text-amber-400" />
                  {o.orderNumber} • {taka(o.totalAmount)}
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search kacchi, kebab, naan, borhani..."
              className="w-full rounded-2xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 shadow-sm focus:border-amber-500 focus:outline-none"
            />
          </div>
          <button
            onClick={() => setOnlyPopular(!onlyPopular)}
            className={`inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-xs font-bold border transition ${
              onlyPopular
                ? "bg-amber-500 text-slate-950 border-amber-500"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Popular</span>
          </button>
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {[{ id: "ALL", name: `All Dishes (${menuItems.length})` }, ...categories].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
                selectedCategory === cat.id
                  ? "bg-slate-900 text-white shadow"
                  : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {filteredMenu.length === 0 && (
            <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 border border-slate-200">
              No dishes match your search.
            </p>
          )}
          {filteredMenu.map((item) => {
            const inCartQty = cart
              .filter((c) => c.menuItem.id === item.id)
              .reduce((s, c) => s + c.quantity, 0);
            return (
              <div
                key={item.id}
                className={`flex gap-3.5 rounded-3xl bg-white p-3.5 shadow-sm border border-slate-200/80 transition ${
                  !item.isAvailable ? "opacity-60" : "hover:border-amber-300"
                }`}
              >
                <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl bg-slate-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                  {item.isPopular && (
                    <span className="absolute left-1.5 top-1.5 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold text-slate-950 shadow">
                      ★ Popular
                    </span>
                  )}
                  {item.isSpicy && (
                    <span className="absolute right-1.5 top-1.5 rounded-full bg-red-600 p-1 text-white shadow">
                      <Flame className="h-3 w-3" />
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 leading-snug">{item.name}</h3>
                    <p className="mt-1 text-xs text-slate-500 line-clamp-2">{item.description}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Clock className="h-3 w-3 text-slate-400" />
                        {item.prepTimeMinutes}m
                      </span>
                      {item.dietaryTags?.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between">
                    <span className="text-base font-extrabold text-slate-900">{taka(item.price)}</span>
                    {!item.isAvailable ? (
                      <span className="rounded-xl bg-slate-200 px-3 py-1.5 text-xs font-bold text-slate-500">
                        Sold Out
                      </span>
                    ) : (
                      <button
                        onClick={() => addToCart(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-amber-500 hover:text-slate-950 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add {inCartQty > 0 ? `(${inCartQty})` : ""}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </main>

      {/* Floating cart bar */}
      {cartCount > 0 && (
        <div className="fixed bottom-4 inset-x-4 z-40 mx-auto max-w-xl">
          <button
            onClick={() => {
              setFormError(null);
              setIsCartOpen(true);
            }}
            className="w-full flex items-center justify-between rounded-2xl bg-slate-900 p-4 text-white shadow-2xl border border-amber-400/40 hover:bg-slate-800 transition"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-slate-950 font-extrabold">
                {cartCount}
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-amber-400">
                  Checkout • {isDelivery ? "Delivery" : "Pickup"}
                </p>
                <p className="text-[11px] text-slate-300">Review your order</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-base font-extrabold">{taka(subtotal)}</span>
              <ShoppingBag className="h-5 w-5 text-amber-400" />
            </div>
          </button>
        </div>
      )}

      {/* Checkout drawer */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 p-0 sm:p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white p-5 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">Checkout</h3>
                <p className="text-xs text-slate-500">{restaurant.name}</p>
              </div>
              <button
                onClick={() => setIsCartOpen(false)}
                aria-label="Close checkout"
                className="rounded-full bg-slate-100 p-2 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4">{fulfillmentToggle(false)}</div>

            {/* Cart lines */}
            <div className="mt-3 divide-y divide-slate-100">
              {cart.length === 0 && (
                <p className="py-6 text-center text-sm text-slate-500">Your cart is empty.</p>
              )}
              {cart.map((c, idx) => (
                <div key={`${c.menuItem.id}-${idx}`} className="py-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{c.menuItem.name}</p>
                      <p className="text-xs font-semibold text-slate-500">{taka(c.menuItem.price)} each</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => updateCartQty(idx, -1)}
                        aria-label="Remove one"
                        className="h-7 w-7 rounded-lg border border-slate-300 flex items-center justify-center text-slate-700"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center text-xs font-extrabold">{c.quantity}</span>
                      <button
                        onClick={() => updateCartQty(idx, 1)}
                        aria-label="Add one"
                        className="h-7 w-7 rounded-lg bg-slate-900 text-white flex items-center justify-center"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-500 mr-1">Spice:</span>
                    {["Mild", "Medium", "Naga Spicy"].map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => updateCartSpice(idx, sp)}
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold border ${
                          c.spiceLevel === sp
                            ? "bg-amber-500 text-slate-950 border-amber-500"
                            : "bg-slate-50 text-slate-600 border-slate-200"
                        }`}
                      >
                        {sp}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Customer details */}
            <div className="mt-3 space-y-3 border-t pt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="co-name" className="block text-[11px] font-bold text-slate-600 mb-1">
                    Your Name *
                  </label>
                  <input
                    id="co-name"
                    type="text"
                    autoComplete="name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Tanvir Ahmed"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="co-phone" className="block text-[11px] font-bold text-slate-600 mb-1">
                    Mobile Number *
                  </label>
                  <input
                    id="co-phone"
                    type="tel"
                    autoComplete="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  />
                </div>
              </div>

              {isDelivery && (
                <>
                  <div>
                    <label htmlFor="co-address" className="block text-[11px] font-bold text-slate-600 mb-1">
                      Delivery Address *
                    </label>
                    <textarea
                      id="co-address"
                      rows={2}
                      autoComplete="street-address"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="House 12, Road 5, Block C, Banani, Dhaka"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                    />
                    {restaurant.deliveryAreaNote && (
                      <p className="mt-1 text-[11px] text-slate-500">{restaurant.deliveryAreaNote}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="co-dnote" className="block text-[11px] font-bold text-slate-600 mb-1">
                      Note for the Rider
                    </label>
                    <input
                      id="co-dnote"
                      type="text"
                      value={deliveryNote}
                      onChange={(e) => setDeliveryNote(e.target.value)}
                      placeholder="e.g. 3rd floor, call when downstairs"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                    />
                  </div>
                </>
              )}

              <div>
                <label htmlFor="co-knote" className="block text-[11px] font-bold text-slate-600 mb-1">
                  Special Instructions for Kitchen
                </label>
                <input
                  id="co-knote"
                  type="text"
                  value={specialNote}
                  onChange={(e) => setSpecialNote(e.target.value)}
                  placeholder="e.g. Less oil, extra salad..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            {/* Payment */}
            <div className="mt-4 border-t pt-4">
              <p className="text-xs font-bold text-slate-700 mb-2">Payment</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {cashEnabled && (
                  <PaymentChoice
                    active={paymentMethod === "CASH"}
                    onClick={() => setPaymentMethod("CASH")}
                    label={isDelivery ? "Cash on Delivery" : "Pay at Counter"}
                    sub="Cash when you get it"
                    dot="bg-amber-600"
                  />
                )}
                {enabledOnlineMethods.map((m) => (
                  <PaymentChoice
                    key={m.id}
                    active={paymentMethod === m.id}
                    onClick={() => setPaymentMethod(m.id)}
                    label={m.label}
                    sub={`${m.sub} • Pay now`}
                    dot={m.dot}
                  />
                ))}
              </div>
            </div>

            {/* Totals */}
            <div className="mt-4 rounded-2xl bg-slate-50 p-4 space-y-2 text-xs border border-slate-200/80">
              <div className="flex justify-between text-slate-600">
                <span>Food Subtotal</span>
                <span className="font-semibold">{taka(subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>VAT ({restaurant.vatPercentage}%)</span>
                <span className="font-semibold">{taka(vatAmount)}</span>
              </div>
              {isDelivery && (
                <div className="flex justify-between text-slate-600">
                  <span>Delivery Fee</span>
                  <span className={`font-semibold ${deliveryFee === 0 ? "text-emerald-700" : ""}`}>
                    {deliveryFee === 0 ? "FREE" : taka(deliveryFee)}
                  </span>
                </div>
              )}
              <div className="border-t pt-2 flex justify-between text-base font-extrabold text-slate-900">
                <span>Total</span>
                <span>{taka(total)}</span>
              </div>
              {isDelivery && restaurant.freeDeliveryAbove > 0 && !freeDelivery && subtotal > 0 && (
                <p className="text-[11px] font-semibold text-emerald-700">
                  Add {taka(restaurant.freeDeliveryAbove - subtotal)} more for free delivery
                </p>
              )}
              {belowMinimum && (
                <p className="text-[11px] font-semibold text-red-600">
                  Minimum order for delivery is {taka(restaurant.deliveryMinOrder)}
                </p>
              )}
            </div>

            {formError && (
              <div
                role="alert"
                className="mt-3 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700"
              >
                {formError}
              </div>
            )}

            <button
              onClick={handlePlaceOrder}
              disabled={submitting || cart.length === 0 || !acceptingOrders}
              className="mt-4 w-full rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-300 disabled:text-slate-500 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg transition"
            >
              {submitting
                ? "Placing your order..."
                : paymentMethod === "CASH"
                ? `Place ${isDelivery ? "Delivery" : "Pickup"} Order • ${taka(total)}`
                : `Pay ${taka(total)} & Place Order`}
            </button>
            <p className="mt-2 text-center text-[11px] text-slate-500">
              The restaurant will confirm your order and you can track it live.
            </p>
          </div>
        </div>
      )}

      {paymentMethod !== "CASH" && (
        <BangladeshPaymentModal
          isOpen={isPaymentModalOpen}
          onClose={() => setIsPaymentModalOpen(false)}
          method={paymentMethod}
          amountToPay={total}
          totalBill={total}
          splitCount={1}
          tipAmount={0}
          restaurant={restaurant}
          tableNumber={isDelivery ? "DELIVERY" : "PICKUP"}
          contextLabel={isDelivery ? "Delivery order" : "Pickup order"}
          onConfirmPayment={async (details) => submitOrder(details.paymentMethod)}
        />
      )}
    </div>
  );
}

function PaymentChoice({
  active,
  onClick,
  label,
  sub,
  dot,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  sub: string;
  dot: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`relative flex flex-col items-start rounded-2xl border-2 p-2.5 text-left transition ${
        active ? "border-slate-900 bg-slate-50" : "border-slate-200 bg-white hover:border-slate-300"
      }`}
    >
      <div className="flex w-full items-center justify-between">
        <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
        {active && <Check className="h-4 w-4 text-slate-900" />}
      </div>
      <span className="mt-1.5 text-xs font-extrabold text-slate-900">{label}</span>
      <span className="text-[10px] text-slate-500">{sub}</span>
    </button>
  );
}
