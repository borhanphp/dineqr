"use client";

import React, { useCallback, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  BellRing,
  CheckCircle2,
  ChefHat,
  Clock,
  CreditCard,
  Flame,
  Minus,
  Plus,
  QrCode,
  Receipt,
  Search,
  ShoppingBag,
  Sparkles,
  Users,
  Utensils,
  Wifi,
  X,
  ArrowLeft,
  Check,
  Smartphone,
  Banknote,
  Printer,
} from "lucide-react";
import {
  Category,
  DiningTable,
  MenuItem,
  PaymentMethodType,
  Restaurant,
  ServiceRequest,
  ServiceRequestType,
  TableSession,
} from "@/lib/types";
import { usePolling } from "@/lib/use-polling";
import BangladeshPaymentModal from "@/components/BangladeshPaymentModal";

interface CartItem {
  menuItem: MenuItem;
  quantity: number;
  spiceLevel: string;
  notes: string;
}

export default function CustomerTableQRPage() {
  const params = useParams<{ slug: string; tableId: string }>();
  const slug = params?.slug || "sultans-lounge";
  const tableId = decodeURIComponent(params?.tableId || "T1");
  // Secret printed in the table's QR code. Without it the menu is browse-only.
  const tableToken = useSearchParams().get("k") || "";

  const [loading, setLoading] = useState(true);
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [table, setTable] = useState<DiningTable | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [activeSession, setActiveSession] = useState<TableSession | null>(null);
  const [paidReceiptSession, setPaidReceiptSession] =
    useState<TableSession | null>(null);
  const [activeRequests, setActiveRequests] = useState<ServiceRequest[]>([]);
  const [canOrder, setCanOrder] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Navigation Tabs: MENU | TAB | PAY
  const [activeView, setActiveView] = useState<"MENU" | "TAB" | "PAY">("MENU");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyPopular, setOnlyPopular] = useState(false);

  // Cart & Ordering state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [guestCount, setGuestCount] = useState(2);
  const [specialNote, setSpecialNote] = useState("");
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Waiter Call Modal
  const [isWaiterModalOpen, setIsWaiterModalOpen] = useState(false);
  const [customWaiterNote, setCustomWaiterNote] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Bill Split, Tip & Payment Gateway state
  const [tipPercent, setTipPercent] = useState<number>(5);
  const [customTip, setCustomTip] = useState<string>("");
  const [splitCount, setSplitCount] = useState<number>(1);
  const [selectedGateway, setSelectedGateway] =
    useState<PaymentMethodType>("BKASH");
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const SCAN_TO_ORDER_MSG = "Please scan the QR code on your table to order, call a waiter or pay.";

  const toastError = async (res: Response, fallback: string) => {
    const data = await res.json().catch(() => ({}));
    showToast(data.error || fallback);
  };

  const fetchTableData = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/table-view?slug=${encodeURIComponent(
          slug
        )}&table=${encodeURIComponent(tableId)}&k=${encodeURIComponent(tableToken)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 404) setLoadError(data.error || "Not found");
        return;
      }
      setLoadError(null);
      setCanOrder(!!data.canOrder);
      setRestaurant(data.restaurant);
      setTable(data.table);
      setCategories(data.categories || []);
      setMenuItems(data.menuItems || []);
      setActiveSession(data.activeSession || null);
      setActiveRequests(data.activeServiceRequests || []);
    } catch {
      // ignore transient network errors
    } finally {
      setLoading(false);
    }
  }, [slug, tableId, tableToken]);

  // Pauses while the guest's phone is locked or the tab is in the background.
  usePolling(fetchTableData, 5000);

  // Filtered menu items
  const filteredMenu = useMemo(() => {
    return menuItems.filter((item) => {
      if (selectedCategory !== "ALL" && item.categoryId !== selectedCategory) {
        return false;
      }
      if (onlyPopular && !item.isPopular) return false;
      if (
        searchQuery.trim() &&
        !item.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !item.description.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [menuItems, selectedCategory, onlyPopular, searchQuery]);

  const addToCart = (item: MenuItem, spiceLevel = "Medium") => {
    setCart((prev) => {
      const existingIdx = prev.findIndex(
        (c) => c.menuItem.id === item.id && c.spiceLevel === spiceLevel
      );
      if (existingIdx > -1) {
        const updated = [...prev];
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantity: updated[existingIdx].quantity + 1,
        };
        return updated;
      }
      return [...prev, { menuItem: item, quantity: 1, spiceLevel, notes: "" }];
    });
    showToast(`Added ${item.name} to table order`);
  };

  const updateCartQty = (idx: number, delta: number) => {
    setCart((prev) => {
      const updated = [...prev];
      const newQty = updated[idx].quantity + delta;
      if (newQty <= 0) {
        updated.splice(idx, 1);
      } else {
        updated[idx] = { ...updated[idx], quantity: newQty };
      }
      return updated;
    });
  };

  const updateCartSpice = (idx: number, spiceLevel: string) => {
    setCart((prev) => {
      const updated = [...prev];
      updated[idx] = { ...updated[idx], spiceLevel };
      return updated;
    });
  };

  const cartCount = cart.reduce((sum, c) => sum + c.quantity, 0);
  const cartSubtotal = cart.reduce(
    (sum, c) => sum + c.menuItem.price * c.quantity,
    0
  );

  const handlePlaceOrderRound = async () => {
    if (!restaurant || cart.length === 0) return;
    if (!canOrder) return showToast(SCAN_TO_ORDER_MSG);
    setSubmittingOrder(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableToken,
          customerName:
            customerName || activeSession?.customerName || "Table Guest",
          customerPhone: customerPhone || activeSession?.customerPhone || undefined,
          guestCount,
          specialNote,
          // Only ids and quantities: the server looks up names and prices.
          items: cart.map((c) => ({
            menuItemId: c.menuItem.id,
            quantity: c.quantity,
            spiceLevel: c.spiceLevel,
            notes: c.notes,
          })),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setActiveSession(data.session);
        setPaidReceiptSession(null);
        setCart([]);
        setSpecialNote("");
        setIsCartOpen(false);
        setActiveView("TAB");
        showToast(
          `Order ${data.order.orderNumber} (Round ${data.order.roundNumber}) sent directly to kitchen!`
        );
      } else {
        await toastError(res, "Could not place your order. Please try again.");
        await fetchTableData();
      }
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleCallWaiter = async (
    type: ServiceRequestType,
    defaultMessage: string
  ) => {
    if (!restaurant) return;
    if (!canOrder) return showToast(SCAN_TO_ORDER_MSG);
    const message = customWaiterNote.trim()
      ? `${defaultMessage} — Note: ${customWaiterNote}`
      : defaultMessage;

    const res = await fetch("/api/service-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tableToken, type, message }),
    });
    if (res.ok) {
      setCustomWaiterNote("");
      setIsWaiterModalOpen(false);
      await fetchTableData();
      showToast("Waiter has been notified for Table " + tableId);
    } else {
      await toastError(res, "Could not reach the waiter. Please try again.");
    }
  };

  // Bill & Tip calculations
  const calculatedTip = useMemo(() => {
    if (!activeSession) return 0;
    if (customTip !== "") {
      return Math.max(0, Number(customTip) || 0);
    }
    return Math.round((activeSession.subtotal * tipPercent) / 100);
  }, [activeSession, tipPercent, customTip]);

  const grandTotalWithTip = useMemo(() => {
    if (!activeSession) return 0;
    return (
      activeSession.subtotal +
      activeSession.vatAmount +
      activeSession.serviceChargeAmount +
      calculatedTip -
      (activeSession.discountAmount || 0)
    );
  }, [activeSession, calculatedTip]);

  const perPersonPayable = useMemo(() => {
    if (splitCount <= 1) return grandTotalWithTip;
    return Math.ceil(grandTotalWithTip / splitCount);
  }, [grandTotalWithTip, splitCount]);

  const handleConfirmGatewayPayment = async (details: {
    paymentMethod: PaymentMethodType;
    customerPhone?: string;
    trxId?: string;
  }) => {
    if (!activeSession) return;
    if (!canOrder) return showToast(SCAN_TO_ORDER_MSG);
    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tableToken,
        paymentMethod: details.paymentMethod,
        tipAmount: calculatedTip,
        splitCount,
        customerPhone: details.customerPhone || undefined,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      setIsPaymentModalOpen(false);
      if (data.awaitingCash) {
        // Cash is settled by the waiter from the dashboard, not by the guest.
        setActiveSession(data.session);
        showToast("Your waiter is on the way to collect the cash payment.");
        await fetchTableData();
        return;
      }
      setPaidReceiptSession(data.session);
      setActiveSession(null);
      showToast("Payment Successful! Thank you for dining with us.");
      await fetchTableData();
    } else {
      setIsPaymentModalOpen(false);
      await toastError(res, "Payment failed. Please try again.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-white p-6">
        <QrCode className="h-14 w-14 text-amber-400 animate-bounce" />
        <h2 className="mt-4 text-xl font-bold">Loading Table {tableId} Menu...</h2>
        <p className="mt-1 text-sm text-slate-400">
          Connecting to restaurant kitchen & live table tab
        </p>
      </div>
    );
  }

  if (!restaurant || loadError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Table Not Found</h1>
        <p className="mt-2 text-sm text-slate-600">
          {loadError || <>We couldn&apos;t find a restaurant with slug &quot;{slug}&quot;.</>}
        </p>
        <Link
          href="/"
          className="mt-5 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Back to Home
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 pb-28">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-2xl border border-slate-700">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Restaurant & Table QR Header */}
      <header className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white shadow-lg">
        <div className="mx-auto max-w-2xl px-4 pt-4 pb-5">
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-white/20 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Platform Home</span>
            </Link>

            <div className="flex items-center gap-2">
              {restaurant.wifiName && (
                <div className="hidden sm:flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] text-slate-200">
                  <Wifi className="h-3.5 w-3.5 text-amber-400" />
                  <span>
                    Wi-Fi: <strong>{restaurant.wifiName}</strong> ({restaurant.wifiPassword})
                  </span>
                </div>
              )}

              <button
                onClick={() => setIsWaiterModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 hover:bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-md transition"
              >
                <BellRing className="h-3.5 w-3.5" />
                <span>Call Waiter</span>
                {activeRequests.length > 0 && (
                  <span className="ml-0.5 rounded-full bg-slate-950 px-1.5 py-0.2 text-[10px] text-amber-400">
                    {activeRequests.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="mt-4 flex items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                <QrCode className="h-3.5 w-3.5" />
                <span>
                  TABLE {table?.tableNumber || tableId} • {table?.zone || "Main Dining"}
                </span>
              </div>
              <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight">
                {restaurant.name}
              </h1>
              <p className="mt-1 text-xs text-slate-300 line-clamp-2">
                {restaurant.description}
              </p>
            </div>
          </div>

          {/* Active Session Summary Bar */}
          {activeSession && (
            <div className="mt-4 flex items-center justify-between rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-md border border-white/15">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
                  <ChefHat className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">
                    Running Table Tab • {activeSession.orders.length} Round(s) Ordered
                  </p>
                  <p className="text-[11px] text-slate-300">
                    Order anytime during your meal & pay once when finished
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-slate-300">Current Bill</p>
                <p className="text-base font-extrabold text-amber-400">
                  ৳{activeSession.totalAmount.toLocaleString()}
                </p>
              </div>
            </div>
          )}

          {/* 3-Step Mode Switcher */}
          <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-slate-950/60 p-1.5 border border-white/10">
            <button
              onClick={() => setActiveView("MENU")}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                activeView === "MENU"
                  ? "bg-amber-500 text-slate-950 shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Utensils className="h-4 w-4" />
              <span>1. Menu</span>
            </button>

            <button
              onClick={() => setActiveView("TAB")}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                activeView === "TAB"
                  ? "bg-amber-500 text-slate-950 shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>
                2. My Orders{" "}
                {activeSession ? `(${activeSession.orders.length})` : ""}
              </span>
            </button>

            <button
              onClick={() => setActiveView("PAY")}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                activeView === "PAY"
                  ? "bg-emerald-500 text-slate-950 shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <CreditCard className="h-4 w-4" />
              <span>3. Pay Bill</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-2xl px-4 pt-5">
        {!canOrder && (
          <div className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
            <QrCode className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="text-sm font-bold">Browsing the menu only</p>
              <p className="text-xs">{SCAN_TO_ORDER_MSG}</p>
            </div>
          </div>
        )}
        {/* ==================== VIEW 1: FULL RESTAURANT MENU ==================== */}
        {activeView === "MENU" && (
          <div className="space-y-4">
            {/* Search & Quick Filter */}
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

            {/* Category Pills */}
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              <button
                onClick={() => setSelectedCategory("ALL")}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
                  selectedCategory === "ALL"
                    ? "bg-slate-900 text-white shadow"
                    : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                }`}
              >
                All Dishes ({menuItems.length})
              </button>
              {categories.map((cat) => (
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

            {/* Dish Cards */}
            <div className="space-y-3">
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
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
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
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-bold text-slate-900 leading-snug">
                            {item.name}
                          </h3>
                        </div>
                        <p className="mt-1 text-xs text-slate-500 line-clamp-2">
                          {item.description}
                        </p>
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
                        <span className="text-base font-extrabold text-slate-900">
                          ৳{item.price.toLocaleString()}
                        </span>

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
                            <span>
                              Add {inCartQty > 0 ? `(${inCartQty})` : ""}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== VIEW 2: LIVE KITCHEN TRACKER & TABLE TAB ==================== */}
        {activeView === "TAB" && (
          <div className="space-y-4">
            {!activeSession ? (
              <div className="rounded-3xl bg-white p-8 text-center shadow-sm border border-slate-200">
                <ChefHat className="mx-auto h-12 w-12 text-slate-400" />
                <h3 className="mt-3 text-lg font-bold text-slate-900">
                  No Active Orders on Table {tableId} Yet
                </h3>
                <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
                  Browse our menu and place your first order! You can order multiple
                  rounds during your meal and pay your total bill at the end.
                </p>
                <button
                  onClick={() => setActiveView("MENU")}
                  className="mt-5 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-slate-950 shadow"
                >
                  Browse Menu & Order Now
                </button>
              </div>
            ) : (
              <>
                <div className="rounded-3xl bg-white p-5 shadow-sm border border-slate-200">
                  <div className="flex items-center justify-between border-b pb-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
                        Live Kitchen Status • Auto-Updating
                      </span>
                      <h2 className="text-lg font-extrabold text-slate-900">
                        Table {tableId} Dining Session
                      </h2>
                    </div>
                    <button
                      onClick={() => setActiveView("MENU")}
                      className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
                    >
                      + Order More Food
                    </button>
                  </div>

                  {/* Rounds List */}
                  <div className="mt-4 space-y-4">
                    {activeSession.orders.map((order) => {
                      const statusSteps = [
                        "PENDING",
                        "PREPARING",
                        "READY",
                        "SERVED",
                      ];
                      const currentStepIdx = statusSteps.indexOf(order.status);

                      const badgeColors: Record<string, string> = {
                        PENDING: "bg-amber-100 text-amber-800 border-amber-300",
                        PREPARING: "bg-blue-100 text-blue-800 border-blue-300",
                        READY:
                          "bg-purple-100 text-purple-800 border-purple-300",
                        SERVED:
                          "bg-emerald-100 text-emerald-800 border-emerald-300",
                        CANCELLED: "bg-red-100 text-red-800 border-red-300",
                      };

                      const statusLabels: Record<string, string> = {
                        PENDING: "Sent to Kitchen",
                        PREPARING: "Chef is Preparing",
                        READY: "Ready — Waiter Bringing",
                        SERVED: "Served at Table",
                        CANCELLED: "Cancelled",
                      };

                      return (
                        <div
                          key={order.id}
                          className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-amber-400">
                                Round {order.roundNumber}
                              </span>
                              <span className="ml-2 text-xs font-semibold text-slate-500">
                                #{order.orderNumber}
                              </span>
                            </div>
                            <span
                              className={`rounded-full border px-3 py-1 text-xs font-bold ${
                                badgeColors[order.status] || ""
                              }`}
                            >
                              {statusLabels[order.status] || order.status}
                            </span>
                          </div>

                          {/* 4-Step Visual Progress Bar */}
                          {order.status !== "CANCELLED" && (
                            <div className="mt-3 grid grid-cols-4 gap-1.5">
                              {["Received", "Cooking", "Ready", "Served"].map(
                                (label, idx) => (
                                  <div key={label} className="text-center">
                                    <div
                                      className={`h-1.5 rounded-full ${
                                        idx <= currentStepIdx
                                          ? "bg-emerald-500"
                                          : "bg-slate-200"
                                      }`}
                                    />
                                    <span
                                      className={`mt-1 block text-[10px] font-semibold ${
                                        idx <= currentStepIdx
                                          ? "text-emerald-700"
                                          : "text-slate-400"
                                      }`}
                                    >
                                      {label}
                                    </span>
                                  </div>
                                )
                              )}
                            </div>
                          )}

                          {/* Ordered Items */}
                          <div className="mt-3 divide-y divide-slate-200/70 text-xs">
                            {order.items.map((it) => (
                              <div
                                key={it.id}
                                className="flex items-center justify-between py-2"
                              >
                                <div>
                                  <span className="font-bold text-slate-900">
                                    {it.quantity}x {it.name}
                                  </span>
                                  {it.spiceLevel && (
                                    <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] text-slate-700">
                                      {it.spiceLevel}
                                    </span>
                                  )}
                                </div>
                                <span className="font-bold text-slate-800">
                                  ৳{(it.price * it.quantity).toLocaleString()}
                                </span>
                              </div>
                            ))}
                          </div>

                          {order.specialNote && (
                            <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
                              Kitchen Note: &quot;{order.specialNote}&quot;
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Proceed to Pay CTA */}
                  <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl bg-slate-900 p-4 text-white">
                    <div>
                      <p className="text-xs text-slate-300">
                        Finished eating? Pay directly from your phone
                      </p>
                      <p className="text-lg font-extrabold text-amber-400">
                        Total Combined Bill: ৳
                        {activeSession.totalAmount.toLocaleString()} (incl. VAT)
                      </p>
                    </div>
                    <button
                      onClick={() => setActiveView("PAY")}
                      className="w-full sm:w-auto rounded-xl bg-emerald-500 hover:bg-emerald-400 px-5 py-3 text-xs font-extrabold text-slate-950 shadow-lg transition"
                    >
                      Proceed to Pay Bill →
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* ==================== VIEW 3: POST-MEAL BILL & BANGLADESHI PAYMENT GATEWAYS ==================== */}
        {activeView === "PAY" && (
          <div className="space-y-4">
            {/* Digital Receipt if just paid */}
            {paidReceiptSession ? (
              <div className="rounded-3xl bg-white p-6 shadow-lg border-2 border-emerald-500">
                <div className="text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                    <CheckCircle2 className="h-10 w-10" />
                  </div>
                  <span className="mt-3 inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-800">
                    OFFICIAL PAID RECEIPT
                  </span>
                  <h2 className="mt-2 text-2xl font-extrabold text-slate-900">
                    ৳{paidReceiptSession.paidAmount.toLocaleString()} Paid
                  </h2>
                  <p className="text-xs text-slate-500">
                    {restaurant.name} • Table {paidReceiptSession.tableNumber}
                  </p>
                </div>

                <div className="mt-5 rounded-2xl bg-slate-50 p-4 text-xs space-y-2 border border-slate-200">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Transaction ID:</span>
                    <span className="font-mono font-bold text-slate-900">
                      {paidReceiptSession.paymentTrxId}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Payment Gateway:</span>
                    <span className="font-bold text-emerald-700">
                      {paidReceiptSession.paymentMethod}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Paid At:</span>
                    <span className="font-medium text-slate-800">
                      {paidReceiptSession.paidAt
                        ? new Date(paidReceiptSession.paidAt).toLocaleString()
                        : "Just now"}
                    </span>
                  </div>
                  {paidReceiptSession.paymentSplitCount > 1 && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Bill Split:</span>
                      <span className="font-bold text-slate-800">
                        Split among {paidReceiptSession.paymentSplitCount} guests
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex gap-3 no-print">
                  <button
                    onClick={() => window.print()}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 py-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="h-4 w-4" />
                    <span>Print / Save PDF</span>
                  </button>
                  <button
                    onClick={() => {
                      setPaidReceiptSession(null);
                      setActiveView("MENU");
                    }}
                    className="flex-1 rounded-xl bg-slate-900 py-3 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    Start New Order
                  </button>
                </div>
              </div>
            ) : !activeSession ? (
              <div className="rounded-3xl bg-white p-8 text-center shadow-sm border border-slate-200">
                <Receipt className="mx-auto h-12 w-12 text-slate-400" />
                <h3 className="mt-3 text-lg font-bold text-slate-900">
                  No Unpaid Bill for Table {tableId}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Place an order from the menu first, and your combined table bill will
                  appear here.
                </p>
                <button
                  onClick={() => setActiveView("MENU")}
                  className="mt-4 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-slate-950"
                >
                  Go to Menu
                </button>
              </div>
            ) : (
              <>
                {/* Itemized Table Bill Card */}
                <div className="rounded-3xl bg-white p-5 shadow-sm border border-slate-200">
                  <div className="flex items-center justify-between border-b pb-3">
                    <div>
                      <h2 className="text-lg font-extrabold text-slate-900">
                        Final Table {tableId} Bill
                      </h2>
                      <p className="text-xs text-slate-500">
                        Combined across {activeSession.orders.length} ordering round(s)
                      </p>
                    </div>
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                      Unpaid Tab
                    </span>
                  </div>

                  {/* All Items Ordered */}
                  <div className="mt-3 divide-y divide-slate-100 text-xs">
                    {activeSession.orders.flatMap((ord) =>
                      ord.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between py-2.5"
                        >
                          <div>
                            <span className="font-bold text-slate-900">
                              {item.quantity}x {item.name}
                            </span>
                            <span className="ml-2 text-[10px] text-slate-400">
                              (Round {ord.roundNumber})
                            </span>
                          </div>
                          <span className="font-bold text-slate-900">
                            ৳{(item.price * item.quantity).toLocaleString()}
                          </span>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Tip Selector */}
                  <div className="mt-4 border-t pt-4">
                    <label className="block text-xs font-bold text-slate-700 mb-2">
                      Add Server Tip (Optional)
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {[0, 5, 10].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => {
                            setTipPercent(pct);
                            setCustomTip("");
                          }}
                          className={`rounded-xl py-2 text-xs font-bold border transition ${
                            customTip === "" && tipPercent === pct
                              ? "bg-slate-900 text-white border-slate-900"
                              : "bg-slate-50 text-slate-700 border-slate-200"
                          }`}
                        >
                          {pct === 0 ? "No Tip" : `${pct}%`}
                        </button>
                      ))}
                      <input
                        type="number"
                        placeholder="Custom ৳"
                        value={customTip}
                        onChange={(e) => setCustomTip(e.target.value)}
                        className="rounded-xl border border-slate-200 px-2.5 py-2 text-center text-xs font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Bill Splitter */}
                  <div className="mt-4 border-t pt-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                          <Users className="h-4 w-4 text-slate-500" />
                          <span>Split Bill Among Friends</span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Divide total bill equally per person
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSplitCount(Math.max(1, splitCount - 1))}
                          className="h-8 w-8 rounded-lg border border-slate-300 flex items-center justify-center font-bold text-slate-700"
                        >
                          -
                        </button>
                        <span className="w-8 text-center text-sm font-extrabold">
                          {splitCount}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSplitCount(Math.min(12, splitCount + 1))}
                          className="h-8 w-8 rounded-lg border border-slate-300 flex items-center justify-center font-bold text-slate-700"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Subtotal / VAT / Service Charge Breakdown */}
                  <div className="mt-4 rounded-2xl bg-slate-50 p-4 space-y-2 text-xs border border-slate-200/80">
                    <div className="flex justify-between text-slate-600">
                      <span>Food & Beverage Subtotal</span>
                      <span className="font-semibold">
                        ৳{activeSession.subtotal.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Govt. VAT ({restaurant.vatPercentage}%)</span>
                      <span className="font-semibold">
                        ৳{activeSession.vatAmount.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>
                        Service Charge ({restaurant.serviceChargePercentage}%)
                      </span>
                      <span className="font-semibold">
                        ৳{activeSession.serviceChargeAmount.toLocaleString()}
                      </span>
                    </div>
                    {calculatedTip > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Staff Appreciation Tip</span>
                        <span className="font-semibold">
                          +৳{calculatedTip.toLocaleString()}
                        </span>
                      </div>
                    )}
                    <div className="border-t pt-2 flex justify-between text-base font-extrabold text-slate-900">
                      <span>Grand Total</span>
                      <span>৳{grandTotalWithTip.toLocaleString()}</span>
                    </div>
                    {splitCount > 1 && (
                      <div className="flex justify-between text-sm font-extrabold text-amber-700 pt-1">
                        <span>Each Person Pays (÷{splitCount})</span>
                        <span>৳{perPersonPayable.toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bangladeshi Payment Methods Grid */}
                <div className="rounded-3xl bg-white p-5 shadow-sm border border-slate-200">
                  <h3 className="text-sm font-extrabold text-slate-900 mb-1">
                    Select Payment Method (Bangladesh Gateways)
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">
                    Instant automatic table checkout with MFS, Bangla QR, Cards, or Cash
                  </p>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {[
                      {
                        id: "BKASH" as PaymentMethodType,
                        label: "bKash",
                        sub: "বিকাশ পেমেন্ট",
                        color: "border-[#E2136E] bg-[#E2136E]/5 text-[#E2136E]",
                        dot: "bg-[#E2136E]",
                      },
                      {
                        id: "NAGAD" as PaymentMethodType,
                        label: "Nagad",
                        sub: "নগদ পেমেন্ট",
                        color: "border-[#F7941D] bg-[#F7941D]/5 text-[#d97706]",
                        dot: "bg-[#F7941D]",
                      },
                      {
                        id: "BANGLA_QR" as PaymentMethodType,
                        label: "Bangla QR",
                        sub: "বাংলা কিউআর",
                        color: "border-emerald-600 bg-emerald-50 text-emerald-800",
                        dot: "bg-emerald-600",
                      },
                      {
                        id: "ROCKET" as PaymentMethodType,
                        label: "Rocket",
                        sub: "ডাচ-বাংলা রকেট",
                        color: "border-[#8C3494] bg-[#8C3494]/5 text-[#8C3494]",
                        dot: "bg-[#8C3494]",
                      },
                      {
                        id: "UPAY" as PaymentMethodType,
                        label: "Upay",
                        sub: "উপায় ওয়ালেট",
                        color: "border-[#0054A6] bg-[#0054A6]/5 text-[#0054A6]",
                        dot: "bg-[#0054A6]",
                      },
                      {
                        id: "SSLCOMMERZ_CARD" as PaymentMethodType,
                        label: "Card / Bank",
                        sub: "Visa / Master / Nexus",
                        color: "border-blue-700 bg-blue-50 text-blue-900",
                        dot: "bg-blue-700",
                      },
                      {
                        id: "DIGITAL_WALLET" as PaymentMethodType,
                        label: "Digital Wallet",
                        sub: "CellFin / Tap & Pay",
                        color: "border-slate-800 bg-slate-100 text-slate-900",
                        dot: "bg-slate-900",
                      },
                      {
                        id: "CASH" as PaymentMethodType,
                        label: "Cash",
                        sub: "Pay Waiter at Table",
                        color: "border-amber-600 bg-amber-50 text-amber-900",
                        dot: "bg-amber-600",
                      },
                    ].map((gw) => {
                      const active = selectedGateway === gw.id;
                      return (
                        <button
                          key={gw.id}
                          type="button"
                          onClick={() => setSelectedGateway(gw.id)}
                          className={`relative flex flex-col items-start rounded-2xl border-2 p-3 text-left transition ${
                            active
                              ? `${gw.color} ring-2 ring-offset-1 ring-slate-900`
                              : "border-slate-200 bg-white hover:border-slate-300"
                          }`}
                        >
                          <div className="flex w-full items-center justify-between">
                            <span
                              className={`h-2.5 w-2.5 rounded-full ${gw.dot}`}
                            />
                            {active && (
                              <Check className="h-4 w-4 text-slate-900" />
                            )}
                          </div>
                          <span className="mt-2 text-xs font-extrabold text-slate-900">
                            {gw.label}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            {gw.sub}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsPaymentModalOpen(true)}
                    className="mt-5 w-full rounded-2xl bg-emerald-600 hover:bg-emerald-500 py-4 text-sm font-extrabold text-white shadow-xl transition flex items-center justify-center gap-2"
                  >
                    <CreditCard className="h-5 w-5" />
                    <span>
                      Pay ৳{perPersonPayable.toLocaleString()} with{" "}
                      {selectedGateway.replace("_", " ")}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </main>

      {/* Floating Bottom Cart Bar */}
      {cartCount > 0 && (
        <div className="fixed bottom-4 inset-x-4 z-40 mx-auto max-w-xl">
          <button
            onClick={() => setIsCartOpen(true)}
            className="w-full flex items-center justify-between rounded-2xl bg-slate-900 p-4 text-white shadow-2xl border border-amber-400/40 hover:bg-slate-800 transition"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-slate-950 font-extrabold">
                {cartCount}
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-amber-400">
                  Review Table {tableId} Order Round
                </p>
                <p className="text-[11px] text-slate-300">
                  Send directly to kitchen • Pay after eating
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-base font-extrabold">
                ৳{cartSubtotal.toLocaleString()}
              </span>
              <ShoppingBag className="h-5 w-5 text-amber-400" />
            </div>
          </button>
        </div>
      )}

      {/* ==================== DRAWER: REVIEW & PLACE ORDER ROUND ==================== */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 p-0 sm:p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white p-5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Confirm Order for Table {tableId}
                </h3>
                <p className="text-xs text-slate-500">
                  Round {(activeSession?.orders.length || 0) + 1} • Added to your
                  table tab
                </p>
              </div>
              <button
                onClick={() => setIsCartOpen(false)}
                className="rounded-full bg-slate-100 p-2 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Cart Items */}
            <div className="mt-4 divide-y divide-slate-100">
              {cart.map((c, idx) => (
                <div key={`${c.menuItem.id}-${idx}`} className="py-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {c.menuItem.name}
                      </p>
                      <p className="text-xs font-semibold text-slate-500">
                        ৳{c.menuItem.price} each
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => updateCartQty(idx, -1)}
                        className="h-7 w-7 rounded-lg border border-slate-300 flex items-center justify-center text-slate-700"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center text-xs font-extrabold">
                        {c.quantity}
                      </span>
                      <button
                        onClick={() => updateCartQty(idx, 1)}
                        className="h-7 w-7 rounded-lg bg-slate-900 text-white flex items-center justify-center"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Spice Level Selector */}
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

            {/* Optional Guest Info & Special Kitchen Note */}
            <div className="mt-4 space-y-3 border-t pt-4">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Your Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={activeSession?.customerName || "e.g. Tanvir"}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Phone (For Receipt)
                  </label>
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder={activeSession?.customerPhone || "017XXXXXXXX"}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Special Instructions for Kitchen
                </label>
                <input
                  type="text"
                  value={specialNote}
                  onChange={(e) => setSpecialNote(e.target.value)}
                  placeholder="e.g. Less oil, extra salad, serve starter first..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="mt-5">
              <button
                onClick={handlePlaceOrderRound}
                disabled={submittingOrder}
                className="w-full rounded-2xl bg-amber-500 hover:bg-amber-400 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg transition"
              >
                {submittingOrder
                  ? "Sending to Kitchen..."
                  : `Send Order to Kitchen • ৳${cartSubtotal.toLocaleString()}`}
              </button>
              <p className="mt-2 text-center text-[11px] text-slate-500">
                No payment required right now. Pay your full bill after completing your meal.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: CALL WAITER / TABLE SERVICE ==================== */}
      {isWaiterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <BellRing className="h-5 w-5 text-amber-500" />
                <h3 className="text-base font-extrabold text-slate-900">
                  Table {tableId} Quick Assistance
                </h3>
              </div>
              <button
                onClick={() => setIsWaiterModalOpen(false)}
                className="rounded-full bg-slate-100 p-1.5 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-2 text-xs text-slate-500">
              Tap an option below to alert your table server immediately:
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {[
                {
                  type: "CALL_WAITER" as ServiceRequestType,
                  label: "Call Waiter",
                  msg: `Table ${tableId} is calling a waiter for assistance.`,
                },
                {
                  type: "WATER" as ServiceRequestType,
                  label: "Request Water",
                  msg: `Table ${tableId} requested drinking water.`,
                },
                {
                  type: "CUTLERY_NAPKINS" as ServiceRequestType,
                  label: "Extra Tissue / Cutlery",
                  msg: `Table ${tableId} requested extra napkins, plates & spoons.`,
                },
                {
                  type: "CLEAN_TABLE" as ServiceRequestType,
                  label: "Clean Table",
                  msg: `Table ${tableId} requested quick table cleaning.`,
                },
                {
                  type: "BRING_BILL" as ServiceRequestType,
                  label: "Bring Cash Bill",
                  msg: `Table ${tableId} requested printed bill / cash payment.`,
                },
              ].map((btn) => (
                <button
                  key={btn.type}
                  onClick={() => handleCallWaiter(btn.type, btn.msg)}
                  className="rounded-2xl border border-slate-200 bg-slate-50 hover:bg-amber-50 hover:border-amber-400 p-3 text-left transition"
                >
                  <p className="text-xs font-bold text-slate-900">{btn.label}</p>
                  <p className="mt-0.5 text-[10px] text-slate-500">Instant Alert</p>
                </button>
              ))}
            </div>

            <div className="mt-3">
              <input
                type="text"
                value={customWaiterNote}
                onChange={(e) => setCustomWaiterNote(e.target.value)}
                placeholder="Optional note (e.g. Bring green chili & lime)..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs"
              />
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: BANGLADESHI PAYMENT GATEWAYS ==================== */}
      {activeSession && (
        <BangladeshPaymentModal
          isOpen={isPaymentModalOpen}
          onClose={() => setIsPaymentModalOpen(false)}
          method={selectedGateway}
          amountToPay={perPersonPayable}
          totalBill={grandTotalWithTip}
          splitCount={splitCount}
          tipAmount={calculatedTip}
          restaurant={restaurant}
          tableNumber={tableId}
          onConfirmPayment={handleConfirmGatewayPayment}
        />
      )}
    </div>
  );
}

