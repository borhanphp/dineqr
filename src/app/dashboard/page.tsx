"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  BellRing,
  Bike,
  LogOut,
  CheckCircle2,
  ChefHat,
  Copy,
  Download,
  ExternalLink,
  MapPin,
  Phone,
  Printer,
  QrCode,
  RefreshCw,
  Settings,
  ShoppingBag,
  Store,
  Trash2,
  Utensils,
} from "lucide-react";
import {
  Category,
  DiningTable,
  MenuItem,
  OnlineOrder,
  OnlineOrderStatus,
  Order,
  OrderStatus,
  Restaurant,
  ServiceRequest,
  TableSession,
} from "@/lib/types";
import { usePolling } from "@/lib/use-polling";

const OPEN_ONLINE_STATUSES: OnlineOrderStatus[] = ["PENDING", "PREPARING", "READY", "OUT_FOR_DELIVERY"];

/** Short two-tone chime for a new online order. Browsers allow it after the first click on the page. */
function playNewOrderChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = "sine";
      const start = ctx.currentTime + i * 0.18;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.3, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.17);
    });
    setTimeout(() => ctx.close().catch(() => {}), 800);
  } catch {
    // Sound is a nice-to-have; the badge and toast still show the new order.
  }
}

/** Customer URL for a table, including the secret token printed in its QR code. */
function tablePathFor(slug: string, tbl: DiningTable) {
  const base = `/r/${slug}/table/${encodeURIComponent(tbl.tableNumber)}`;
  return tbl.qrToken ? `${base}?k=${encodeURIComponent(tbl.qrToken)}` : base;
}

function DashboardContent() {
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [sessions, setSessions] = useState<TableSession[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);
  const [onlineOrders, setOnlineOrders] = useState<OnlineOrder[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<
    "ORDERS" | "ONLINE" | "TABLES" | "MENU" | "REQUESTS" | "SETTINGS"
  >("ORDERS");

  // Online ordering: reject-with-reason form per order, and new-order detection.
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const knownPendingIds = useRef<Set<string> | null>(null);
  const [onlineOrderQr, setOnlineOrderQr] = useState("");

  // QR Data URLs map by tableNumber
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  // Add Table Form
  const [newTableNo, setNewTableNo] = useState("");
  const [newTableName, setNewTableName] = useState("");
  const [newTableCap, setNewTableCap] = useState("4");
  const [newTableZone, setNewTableZone] = useState("Main Hall");

  // Add Menu Item Form
  const [newItemName, setNewItemName] = useState("");
  const [newItemCategory, setNewItemCategory] = useState("");
  const [newItemPrice, setNewItemPrice] = useState("");
  const [newItemDesc, setNewItemDesc] = useState("");
  const [newItemImage, setNewItemImage] = useState("");
  const [newItemPrep, setNewItemPrep] = useState("15");
  const [newItemPopular, setNewItemPopular] = useState(true);
  const [newItemSpicy, setNewItemSpicy] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");

  // Settings Form state
  const [vatPct, setVatPct] = useState("5");
  const [scPct, setScPct] = useState("5");
  const [wifiName, setWifiName] = useState("");
  const [wifiPass, setWifiPass] = useState("");
  const [bkashNo, setBkashNo] = useState("");
  const [nagadNo, setNagadNo] = useState("");
  const [rocketNo, setRocketNo] = useState("");
  const [banglaQrId, setBanglaQrId] = useState("");
  const [sslStoreId, setSslStoreId] = useState("");

  // Online ordering settings
  const [pickupEnabled, setPickupEnabled] = useState(true);
  const [deliveryEnabled, setDeliveryEnabled] = useState(false);
  const [onlinePaused, setOnlinePaused] = useState(false);
  const [deliveryFee, setDeliveryFee] = useState("60");
  const [deliveryMinOrder, setDeliveryMinOrder] = useState("0");
  const [freeDeliveryAbove, setFreeDeliveryAbove] = useState("0");
  const [deliveryAreaNote, setDeliveryAreaNote] = useState("");
  const [pickupEta, setPickupEta] = useState("20");
  const [deliveryEta, setDeliveryEta] = useState("45");

  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // Settings inputs are filled from the server once, so the 4s poll never
  // overwrites what the owner is typing.
  const settingsLoaded = useRef(false);

  const fetchDashboardData = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.status === 401) {
        window.location.href = "/register?mode=login";
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      setRestaurant(data.restaurant);
      setCategories(data.categories || []);
      setMenuItems(data.menuItems || []);
      setTables(data.tables || []);
      setSessions(data.sessions || []);
      setOrders(data.orders || []);
      setServiceRequests(data.serviceRequests || []);

      const online: OnlineOrder[] = data.onlineOrders || [];
      setOnlineOrders(online);
      // Chime for online orders that arrived since the last poll (not on first load).
      const pendingIds = online.filter((o) => o.status === "PENDING").map((o) => o.id);
      if (knownPendingIds.current) {
        const fresh = online.filter(
          (o) => o.status === "PENDING" && !knownPendingIds.current!.has(o.id)
        );
        if (fresh.length > 0) {
          playNewOrderChime();
          notify(
            `New online ${fresh[0].fulfillmentType === "DELIVERY" ? "delivery" : "pickup"} order ${
              fresh[0].orderNumber
            }!`
          );
        }
      }
      knownPendingIds.current = new Set([...(knownPendingIds.current ?? []), ...pendingIds]);

      if (data.categories?.length > 0 && !newItemCategory) {
        setNewItemCategory(data.categories[0].id);
      }

      // Sync settings fields on first load only
      if (data.restaurant && !settingsLoaded.current) {
        settingsLoaded.current = true;
        setVatPct(String(data.restaurant.vatPercentage));
        setScPct(String(data.restaurant.serviceChargePercentage));
        setWifiName(data.restaurant.wifiName || "");
        setWifiPass(data.restaurant.wifiPassword || "");
        setBkashNo(data.restaurant.paymentConfig?.bkashMerchantNumber || "");
        setNagadNo(data.restaurant.paymentConfig?.nagadMerchantNumber || "");
        setRocketNo(data.restaurant.paymentConfig?.rocketMerchantNumber || "");
        setBanglaQrId(data.restaurant.paymentConfig?.banglaQrMerchantId || "");
        setSslStoreId(data.restaurant.paymentConfig?.sslcommerzStoreId || "");
        setPickupEnabled(data.restaurant.pickupEnabled);
        setDeliveryEnabled(data.restaurant.deliveryEnabled);
        setOnlinePaused(data.restaurant.onlineOrdersPaused);
        setDeliveryFee(String(data.restaurant.deliveryFee));
        setDeliveryMinOrder(String(data.restaurant.deliveryMinOrder));
        setFreeDeliveryAbove(String(data.restaurant.freeDeliveryAbove));
        setDeliveryAreaNote(data.restaurant.deliveryAreaNote || "");
        setPickupEta(String(data.restaurant.pickupEtaMinutes));
        setDeliveryEta(String(data.restaurant.deliveryEtaMinutes));
      }
    } finally {
      setLoading(false);
    }
  }, [newItemCategory]);

  // Kitchen board stays fresh while visible; no requests from a background tab.
  usePolling(fetchDashboardData, 4000);

  // Generate QR codes for all tables
  useEffect(() => {
    if (!restaurant || tables.length === 0) return;
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "http://localhost:3000";

    tables.forEach((tbl) => {
      const url = `${origin}${tablePathFor(restaurant.slug, tbl)}`;
      QRCode.toDataURL(url, {
        width: 280,
        margin: 2,
        color: { dark: "#0f172a", light: "#ffffff" },
      })
        .then((dataUrl) => {
          setQrMap((prev) => ({ ...prev, [tbl.tableNumber]: dataUrl }));
        })
        .catch(() => {});
    });
  }, [restaurant, tables]);

  // QR for the public pickup/delivery page, for flyers, Facebook and the shop window.
  const onlineOrderPath = restaurant ? `/r/${restaurant.slug}/order` : "";
  useEffect(() => {
    if (!onlineOrderPath) return;
    QRCode.toDataURL(`${window.location.origin}${onlineOrderPath}`, {
      width: 280,
      margin: 2,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then(setOnlineOrderQr)
      .catch(() => {});
  }, [onlineOrderPath]);

  const handleOnlineOrderStatus = async (
    order: OnlineOrder,
    status: OnlineOrderStatus,
    rejectionReason?: string
  ) => {
    const res = await fetch("/api/online-orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: order.id, status, rejectionReason }),
    });
    if (res.ok) {
      setRejectingId(null);
      setRejectReason("");
      notify(`${order.orderNumber} → ${status.replace(/_/g, " ").toLowerCase()}`);
      fetchDashboardData();
    } else {
      await showError(res, "Could not update the online order");
      fetchDashboardData();
    }
  };

  const copyOnlineOrderLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${onlineOrderPath}`);
      notify("Online order link copied!");
    } catch {
      notify("Could not copy. Select the link and copy it manually.");
    }
  };

  const tableLink = (tableNumber: string) => {
    const tbl = tables.find((t) => t.tableNumber === tableNumber);
    return restaurant && tbl ? tablePathFor(restaurant.slug, tbl) : "#";
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/register?mode=login";
  };

  const showError = async (res: Response, fallback: string) => {
    const data = await res.json().catch(() => ({}));
    notify(data.error || fallback);
  };

  const handleUpdateOrderStatus = async (
    orderId: string,
    status: OrderStatus
  ) => {
    const res = await fetch("/api/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, status }),
    });
    if (res.ok) {
      notify(`Order updated to ${status}`);
      fetchDashboardData();
    } else {
      await showError(res, "Could not update order");
    }
  };

  const handleMarkSessionCashPaid = async (sessionId: string) => {
    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId,
        paymentMethod: "CASH",
      }),
    });
    if (res.ok) {
      notify("Cash payment recorded & table freed for next guests!");
      fetchDashboardData();
    } else {
      await showError(res, "Could not record payment");
    }
  };

  const handleResolveRequest = async (
    requestId: string,
    status: "ACKNOWLEDGED" | "RESOLVED"
  ) => {
    const res = await fetch("/api/service-requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId, status }),
    });
    if (res.ok) {
      notify(`Service request marked ${status.toLowerCase()}`);
      fetchDashboardData();
    }
  };

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant || !newTableNo.trim()) return;
    const res = await fetch("/api/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tableNumber: newTableNo.trim(),
        displayName: newTableName.trim() || `Table ${newTableNo.trim()}`,
        capacity: Number(newTableCap || 4),
        zone: newTableZone,
      }),
    });
    if (res.ok) {
      setNewTableNo("");
      setNewTableName("");
      notify("New table & QR code created!");
      fetchDashboardData();
    } else {
      const err = await res.json();
      notify(err.error || "Could not create table");
    }
  };

  const handleDeleteTable = async (tableId: string) => {
    const res = await fetch(`/api/tables?id=${encodeURIComponent(tableId)}`, {
      method: "DELETE",
    });
    if (!res.ok) return showError(res, "Could not remove table");
    notify("Table removed");
    fetchDashboardData();
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant || !newCategoryName.trim()) return;
    const res = await fetch("/api/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "category",
        name: newCategoryName.trim(),
      }),
    });
    if (res.ok) {
      setNewCategoryName("");
      notify("Category added!");
      fetchDashboardData();
    } else {
      await showError(res, "Could not add category");
    }
  };

  const handleAddMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant || !newItemName.trim() || !newItemPrice) return;
    const res = await fetch("/api/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryId: newItemCategory || categories[0]?.id,
        name: newItemName.trim(),
        description: newItemDesc.trim() || "Freshly prepared house specialty.",
        price: Number(newItemPrice),
        imageUrl:
          newItemImage.trim() ||
          "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80",
        prepTimeMinutes: Number(newItemPrep || 15),
        isPopular: newItemPopular,
        isSpicy: newItemSpicy,
        dietaryTags: ["Halal"],
      }),
    });
    if (res.ok) {
      setNewItemName("");
      setNewItemPrice("");
      setNewItemDesc("");
      setNewItemImage("");
      notify("Dish added to QR menu!");
      fetchDashboardData();
    } else {
      await showError(res, "Could not add dish");
    }
  };

  const handleToggleItemStock = async (item: MenuItem) => {
    await fetch("/api/menu", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: item.id,
        updates: { isAvailable: !item.isAvailable },
      }),
    });
    notify(`${item.name} marked ${!item.isAvailable ? "In Stock" : "Sold Out"}`);
    fetchDashboardData();
  };

  const handleDeleteMenuItem = async (id: string) => {
    await fetch(`/api/menu?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    notify("Menu item deleted");
    fetchDashboardData();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant) return;
    const res = await fetch("/api/restaurants", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        updates: {
          vatPercentage: Number(vatPct || 5),
          serviceChargePercentage: Number(scPct || 5),
          wifiName,
          wifiPassword: wifiPass,
          pickupEnabled,
          deliveryEnabled,
          onlineOrdersPaused: onlinePaused,
          deliveryFee: Number(deliveryFee || 0),
          deliveryMinOrder: Number(deliveryMinOrder || 0),
          freeDeliveryAbove: Number(freeDeliveryAbove || 0),
          deliveryAreaNote: deliveryAreaNote.trim(),
          pickupEtaMinutes: Number(pickupEta || 20),
          deliveryEtaMinutes: Number(deliveryEta || 45),
          paymentConfig: {
            ...restaurant.paymentConfig,
            bkashMerchantNumber: bkashNo,
            nagadMerchantNumber: nagadNo,
            rocketMerchantNumber: rocketNo,
            banglaQrMerchantId: banglaQrId,
            sslcommerzStoreId: sslStoreId,
          },
        },
      }),
    });
    if (res.ok) {
      notify("Restaurant & Payment Gateway settings saved!");
      fetchDashboardData();
    } else {
      await showError(res, "Could not save settings");
    }
  };

  if (loading || !restaurant) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
        <div className="text-center">
          <RefreshCw className="mx-auto h-10 w-10 animate-spin text-amber-400" />
          <p className="mt-3 text-sm font-bold">
            Loading Restaurant Backend Dashboard...
          </p>
        </div>
      </div>
    );
  }

  const pendingOrders = orders.filter(
    (o) => o.status === "PENDING" || o.status === "PREPARING" || o.status === "READY"
  );
  const pendingRequests = serviceRequests.filter(
    (sr) => sr.status !== "RESOLVED"
  );
  const activeSessions = sessions.filter(
    (s) => s.status === "ACTIVE" || s.status === "BILL_REQUESTED"
  );
  const paidSessions = sessions.filter((s) => s.status === "PAID");
  const openOnlineOrders = onlineOrders.filter((o) => OPEN_ONLINE_STATUSES.includes(o.status));
  const newOnlineOrders = onlineOrders.filter((o) => o.status === "PENDING");
  // Today's online sales: everything not rejected or cancelled.
  const onlineSales = onlineOrders.filter(
    (o) => o.status !== "REJECTED" && o.status !== "CANCELLED"
  );
  const onlineRevenue = onlineSales.reduce((s, o) => s + o.totalAmount, 0);
  const totalRevenue =
    paidSessions.reduce((s, x) => s + x.paidAmount, 0) +
    activeSessions.reduce((s, x) => s + x.totalAmount, 0) +
    onlineRevenue;

  return (
    <div className="min-h-screen bg-slate-100 pb-20">
      {toast && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-xs font-bold text-white shadow-2xl border border-emerald-500/40">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Top Admin Header */}
      <header className="bg-slate-900 text-white border-b border-slate-800 no-print">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-slate-950 font-extrabold shadow"
              >
                <QrCode className="h-6 w-6" />
              </Link>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                    DineQR Restaurant Admin
                  </span>
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    ● Live Sync
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-sm font-extrabold text-white">
                    {restaurant.name}{" "}
                    <span className="font-mono text-xs font-normal text-slate-400">
                      /{restaurant.slug}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href={tables[0] ? tableLink(tables[0].tableNumber) : "#"}
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow transition"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Open Customer Table {tables[0]?.tableNumber ?? ""} View</span>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-bold text-white transition"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-slate-800/90 border border-slate-700/80 p-3.5">
              <p className="text-xs text-slate-400">Today&apos;s Total Sales (BDT)</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-400">
                ৳{totalRevenue.toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {paidSessions.length} paid • {activeSessions.length} running tab(s) •{" "}
                {onlineSales.length} online (৳{onlineRevenue.toLocaleString()})
              </p>
            </div>

            <div className="rounded-2xl bg-slate-800/90 border border-slate-700/80 p-3.5">
              <p className="text-xs text-slate-400">Active Kitchen Orders</p>
              <p className="mt-1 text-2xl font-extrabold text-amber-400">
                {pendingOrders.length}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {orders.filter((o) => o.status === "PENDING").length} new •{" "}
                {orders.filter((o) => o.status === "PREPARING").length} cooking
              </p>
            </div>

            <div className="rounded-2xl bg-slate-800/90 border border-slate-700/80 p-3.5">
              <p className="text-xs text-slate-400">QR Dining Tables</p>
              <p className="mt-1 text-2xl font-extrabold text-white">
                {tables.filter((t) => t.status !== "AVAILABLE").length} /{" "}
                {tables.length}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Occupied tables right now
              </p>
            </div>

            <div className="rounded-2xl bg-slate-800/90 border border-slate-700/80 p-3.5">
              <p className="text-xs text-slate-400">Waiter Service Alerts</p>
              <p className="mt-1 text-2xl font-extrabold text-rose-400">
                {pendingRequests.length}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Customer table bell requests
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="mt-5 flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {[
              {
                id: "ORDERS" as const,
                label: `Kitchen & Table Tabs (${pendingOrders.length})`,
                icon: ChefHat,
              },
              {
                id: "ONLINE" as const,
                label: `Online Orders (${openOnlineOrders.length})`,
                icon: ShoppingBag,
                alert: newOnlineOrders.length,
              },
              {
                id: "TABLES" as const,
                label: `Table QR Codes (${tables.length})`,
                icon: QrCode,
              },
              {
                id: "MENU" as const,
                label: `Menu Builder (${menuItems.length})`,
                icon: Utensils,
              },
              {
                id: "REQUESTS" as const,
                label: `Waiter Bell (${pendingRequests.length})`,
                icon: BellRing,
              },
              {
                id: "SETTINGS" as const,
                label: "BD Payment Gateways & Settings",
                icon: Settings,
              },
            ].map((tab: { id: typeof activeTab; label: string; icon: typeof QrCode; alert?: number }) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative inline-flex items-center gap-2 shrink-0 rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
                    active
                      ? "bg-amber-500 text-slate-950 shadow"
                      : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                  {!!tab.alert && (
                    <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-extrabold text-white animate-pulse">
                      {tab.alert} new
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        {/* ==================== TAB 1: LIVE KITCHEN & WAITER ORDER BOARD ==================== */}
        {activeTab === "ORDERS" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 8 Cols: Live Kitchen Order Board */}
            <div className="lg:col-span-8 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    Live Kitchen & Waiter Order Queue
                  </h2>
                  <p className="text-xs text-slate-500">
                    Update order status to notify customers on their phone in real time
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {orders.map((ord) => {
                  const statusColor: Record<string, string> = {
                    PENDING: "border-amber-400 bg-amber-50/40",
                    PREPARING: "border-blue-400 bg-blue-50/40",
                    READY: "border-purple-400 bg-purple-50/40",
                    SERVED: "border-emerald-300 bg-white",
                    CANCELLED: "border-red-300 bg-red-50/30 opacity-60",
                  };

                  return (
                    <div
                      key={ord.id}
                      className={`rounded-3xl border-2 p-4 shadow-sm bg-white ${
                        statusColor[ord.status] || ""
                      }`}
                    >
                      <div className="flex items-center justify-between border-b pb-2.5">
                        <div className="flex items-center gap-2">
                          <span className="rounded-xl bg-slate-900 px-3 py-1 text-xs font-extrabold text-amber-400">
                            Table {ord.tableNumber}
                          </span>
                          <span className="text-xs font-bold text-slate-700">
                            Round {ord.roundNumber} • {ord.orderNumber}
                          </span>
                        </div>
                        <span className="rounded-full bg-slate-900/10 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-800">
                          {ord.status}
                        </span>
                      </div>

                      <div className="mt-3 space-y-1.5 text-xs">
                        {ord.items.map((it) => (
                          <div
                            key={it.id}
                            className="flex items-center justify-between font-medium text-slate-800"
                          >
                            <span>
                              <strong>{it.quantity}x</strong> {it.name}{" "}
                              {it.spiceLevel ? `(${it.spiceLevel})` : ""}
                            </span>
                            <span className="font-bold">
                              ৳{it.price * it.quantity}
                            </span>
                          </div>
                        ))}
                      </div>

                      {ord.specialNote && (
                        <div className="mt-2.5 rounded-xl bg-amber-100/80 px-3 py-1.5 text-[11px] font-semibold text-amber-900">
                          Note: &quot;{ord.specialNote}&quot;
                        </div>
                      )}

                      {/* Status Action Buttons */}
                      <div className="mt-4 flex flex-wrap gap-2 pt-2 border-t">
                        {ord.status === "PENDING" && (
                          <button
                            onClick={() =>
                              handleUpdateOrderStatus(ord.id, "PREPARING")
                            }
                            className="flex-1 rounded-xl bg-blue-600 hover:bg-blue-700 py-2 text-xs font-bold text-white shadow"
                          >
                            Start Cooking →
                          </button>
                        )}
                        {ord.status === "PREPARING" && (
                          <button
                            onClick={() =>
                              handleUpdateOrderStatus(ord.id, "READY")
                            }
                            className="flex-1 rounded-xl bg-purple-600 hover:bg-purple-700 py-2 text-xs font-bold text-white shadow"
                          >
                            Mark Food Ready →
                          </button>
                        )}
                        {ord.status === "READY" && (
                          <button
                            onClick={() =>
                              handleUpdateOrderStatus(ord.id, "SERVED")
                            }
                            className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 py-2 text-xs font-bold text-white shadow"
                          >
                            Mark Served at Table ✓
                          </button>
                        )}
                        {ord.status !== "SERVED" &&
                          ord.status !== "CANCELLED" && (
                            <button
                              onClick={() =>
                                handleUpdateOrderStatus(ord.id, "CANCELLED")
                              }
                              className="rounded-xl border border-red-300 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50"
                            >
                              Cancel
                            </button>
                          )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right 4 Cols: Running Table Tabs & Paid Bills */}
            <div className="lg:col-span-4 space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900">
                Active Table Tabs & Payments
              </h2>

              {sessions.map((sess) => (
                <div
                  key={sess.id}
                  className="rounded-3xl bg-white p-4 shadow-sm border border-slate-200 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-extrabold text-white">
                        Table {sess.tableNumber}
                      </span>
                      <span className="ml-2 text-xs font-bold text-slate-700">
                        {sess.customerName || "Guest"}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                        sess.status === "PAID"
                          ? "bg-emerald-100 text-emerald-800"
                          : sess.status === "BILL_REQUESTED"
                          ? "bg-rose-100 text-rose-800 animate-pulse"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {sess.status}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 flex justify-between">
                    <span>{sess.orders.length} round(s) ordered</span>
                    <span className="text-sm font-extrabold text-slate-900">
                      Total: ৳{sess.totalAmount.toLocaleString()}
                    </span>
                  </div>

                  {sess.status === "PAID" ? (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] text-emerald-900 flex items-center justify-between">
                      <span>
                        Paid via <strong>{sess.paymentMethod}</strong>
                      </span>
                      <span className="font-mono font-bold">
                        {sess.paymentTrxId}
                      </span>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Link
                        href={tableLink(sess.tableNumber)}
                        target="_blank"
                        className="flex-1 rounded-xl border border-slate-300 py-2 text-center text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        View Table Screen
                      </Link>
                      <button
                        onClick={() => handleMarkSessionCashPaid(sess.id)}
                        className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 py-2 text-xs font-bold text-white shadow"
                      >
                        Collect Cash (৳{sess.totalAmount})
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================== TAB: ONLINE PICKUP & DELIVERY ORDERS ==================== */}
        {activeTab === "ONLINE" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-4">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Online Pickup & Delivery Orders
                </h2>
                <p className="text-xs text-slate-500">
                  Accept new orders, then move them along. Customers see every step live on their phone.
                </p>
              </div>

              {(restaurant.onlineOrdersPaused ||
                (!restaurant.pickupEnabled && !restaurant.deliveryEnabled)) && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold">
                    Online ordering is currently {restaurant.onlineOrdersPaused ? "paused" : "turned off"}.
                    Customers can browse but not order.
                  </span>
                  <button
                    onClick={() => setActiveTab("SETTINGS")}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 font-extrabold text-slate-950"
                  >
                    Open settings
                  </button>
                </div>
              )}

              {openOnlineOrders.length === 0 ? (
                <div className="rounded-3xl bg-white p-8 text-center border border-slate-200">
                  <ShoppingBag className="mx-auto h-10 w-10 text-slate-300" />
                  <p className="mt-2 text-sm font-bold text-slate-700">No online orders in progress</p>
                  <p className="text-xs text-slate-500">
                    Share your order link from the panel on the right to start getting orders.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {openOnlineOrders.map((o) => {
                    const delivery = o.fulfillmentType === "DELIVERY";
                    const unpaid = o.paymentStatus !== "PAID";
                    const minsAgo = Math.max(
                      0,
                      Math.round((Date.now() - new Date(o.createdAt).getTime()) / 60000)
                    );
                    const borderByStatus: Record<string, string> = {
                      PENDING: "border-rose-400 ring-2 ring-rose-200",
                      PREPARING: "border-blue-400",
                      READY: "border-purple-400",
                      OUT_FOR_DELIVERY: "border-sky-400",
                    };
                    const stopStatus: OnlineOrderStatus =
                      o.status === "PENDING" ? "REJECTED" : "CANCELLED";

                    return (
                      <div
                        key={o.id}
                        className={`rounded-3xl border-2 bg-white p-4 shadow-sm ${borderByStatus[o.status] || ""}`}
                      >
                        <div className="flex items-start justify-between gap-2 border-b pb-2.5">
                          <div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-extrabold ${
                                  delivery ? "bg-sky-600 text-white" : "bg-amber-500 text-slate-950"
                                }`}
                              >
                                {delivery ? <Bike className="h-3.5 w-3.5" /> : <Store className="h-3.5 w-3.5" />}
                                {delivery ? "DELIVERY" : "PICKUP"}
                              </span>
                              <span className="text-xs font-extrabold text-slate-900">{o.orderNumber}</span>
                            </div>
                            <p className="mt-1 text-[11px] text-slate-500">
                              {minsAgo === 0 ? "Just now" : `${minsAgo} min ago`}
                              {o.estimatedReadyAt &&
                                ` • ETA ${new Date(o.estimatedReadyAt).toLocaleTimeString([], {
                                  hour: "numeric",
                                  minute: "2-digit",
                                })}`}
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                              o.status === "PENDING"
                                ? "bg-rose-100 text-rose-800 animate-pulse"
                                : "bg-slate-900/10 text-slate-800"
                            }`}
                          >
                            {o.status === "PENDING" ? "NEW" : o.status.replace(/_/g, " ")}
                          </span>
                        </div>

                        <div className="mt-2.5 space-y-1 text-xs">
                          <p className="font-bold text-slate-900">{o.customerName}</p>
                          <a
                            href={`tel:${o.customerPhone}`}
                            className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                          >
                            <Phone className="h-3 w-3" />
                            {o.customerPhone}
                          </a>
                          {delivery && (
                            <p className="flex items-start gap-1 text-slate-700">
                              <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-sky-600" />
                              <span>
                                {o.deliveryAddress}
                                {o.deliveryNote && (
                                  <span className="block text-slate-500">Rider note: {o.deliveryNote}</span>
                                )}
                              </span>
                            </p>
                          )}
                        </div>

                        <div className="mt-2.5 space-y-1 rounded-xl bg-slate-50 p-2.5 text-xs">
                          {o.items.map((it) => (
                            <div key={it.id} className="flex justify-between font-medium text-slate-800">
                              <span>
                                <strong>{it.quantity}x</strong> {it.name}
                                {it.spiceLevel ? ` (${it.spiceLevel})` : ""}
                              </span>
                              <span className="font-bold">৳{it.price * it.quantity}</span>
                            </div>
                          ))}
                        </div>

                        {o.specialNote && (
                          <div className="mt-2 rounded-xl bg-amber-100/80 px-3 py-1.5 text-[11px] font-semibold text-amber-900">
                            Note: &quot;{o.specialNote}&quot;
                          </div>
                        )}

                        <div className="mt-2.5 flex items-center justify-between text-xs">
                          <span
                            className={`rounded-lg px-2 py-0.5 font-extrabold ${
                              unpaid ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {unpaid
                              ? delivery
                                ? "Cash on delivery"
                                : "Pay at counter"
                              : `Paid • ${o.paymentMethod.replace("_", " ")}`}
                          </span>
                          <span className="text-sm font-extrabold text-slate-900">
                            ৳{o.totalAmount.toLocaleString()}
                            {o.deliveryFee > 0 && (
                              <span className="ml-1 text-[10px] font-semibold text-slate-500">
                                (incl. ৳{o.deliveryFee} delivery)
                              </span>
                            )}
                          </span>
                        </div>

                        {rejectingId === o.id ? (
                          <div className="mt-3 space-y-2 border-t pt-3">
                            <input
                              type="text"
                              autoFocus
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              placeholder={
                                stopStatus === "REJECTED"
                                  ? "Reason (e.g. Kitchen closing, out of area)"
                                  : "Reason for cancelling"
                              }
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                            />
                            <div className="flex gap-2">
                              <button
                                onClick={() =>
                                  handleOnlineOrderStatus(o, stopStatus, rejectReason.trim() || undefined)
                                }
                                className="flex-1 rounded-xl bg-red-600 py-2 text-xs font-bold text-white hover:bg-red-700"
                              >
                                Confirm {stopStatus === "REJECTED" ? "Reject" : "Cancel"}
                              </button>
                              <button
                                onClick={() => {
                                  setRejectingId(null);
                                  setRejectReason("");
                                }}
                                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700"
                              >
                                Back
                              </button>
                            </div>
                            {!unpaid && (
                              <p className="text-[11px] font-semibold text-amber-700">
                                This order was paid online. Refund ৳{o.totalAmount} to the customer.
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="mt-3 flex flex-wrap gap-2 border-t pt-3">
                            {o.status === "PENDING" && (
                              <button
                                onClick={() => handleOnlineOrderStatus(o, "PREPARING")}
                                className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 py-2 text-xs font-bold text-white shadow"
                              >
                                Accept & Start Cooking ✓
                              </button>
                            )}
                            {o.status === "PREPARING" && (
                              <button
                                onClick={() => handleOnlineOrderStatus(o, "READY")}
                                className="flex-1 rounded-xl bg-purple-600 hover:bg-purple-700 py-2 text-xs font-bold text-white shadow"
                              >
                                {delivery ? "Packed, Ready for Rider →" : "Ready for Pickup →"}
                              </button>
                            )}
                            {o.status === "READY" && delivery && (
                              <button
                                onClick={() => handleOnlineOrderStatus(o, "OUT_FOR_DELIVERY")}
                                className="flex-1 rounded-xl bg-sky-600 hover:bg-sky-700 py-2 text-xs font-bold text-white shadow"
                              >
                                Send Out for Delivery →
                              </button>
                            )}
                            {((o.status === "READY" && !delivery) || o.status === "OUT_FOR_DELIVERY") && (
                              <button
                                onClick={() => handleOnlineOrderStatus(o, "COMPLETED")}
                                className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 py-2 text-xs font-bold text-white shadow"
                              >
                                {delivery ? "Delivered" : "Picked Up"}
                                {unpaid ? ` & ৳${o.totalAmount} Cash Collected ✓` : " ✓"}
                              </button>
                            )}
                            <button
                              onClick={() => {
                                setRejectingId(o.id);
                                setRejectReason("");
                              }}
                              className="rounded-xl border border-red-300 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50"
                            >
                              {o.status === "PENDING" ? "Reject" : "Cancel"}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right: share link + today's finished orders */}
            <div className="lg:col-span-4 space-y-4">
              <div className="rounded-3xl bg-white p-5 shadow-sm border border-slate-200">
                <h3 className="text-sm font-extrabold text-slate-900">Your online order link</h3>
                <p className="text-[11px] text-slate-500">
                  Share it on Facebook, WhatsApp or print the QR on flyers and the shop window.
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <code className="flex-1 truncate rounded-lg bg-slate-100 px-2.5 py-2 font-mono text-[11px] text-slate-800">
                    {typeof window !== "undefined" ? window.location.origin : ""}
                    {onlineOrderPath}
                  </code>
                  <button
                    onClick={copyOnlineOrderLink}
                    title="Copy link"
                    className="rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-50"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                </div>
                {onlineOrderQr && (
                  <div className="mt-3 text-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={onlineOrderQr} alt="QR code for online ordering" className="mx-auto h-36 w-36" />
                  </div>
                )}
                <div className="mt-3 flex gap-2">
                  <Link
                    href={onlineOrderPath}
                    target="_blank"
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open order page
                  </Link>
                  {onlineOrderQr && (
                    <a
                      href={onlineOrderQr}
                      download={`${restaurant.slug}-online-order-qr.png`}
                      title="Download QR PNG"
                      className="inline-flex items-center justify-center rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>

              <div className="rounded-3xl bg-white p-5 shadow-sm border border-slate-200">
                <h3 className="text-sm font-extrabold text-slate-900">Finished today</h3>
                {onlineOrders.filter((o) => !OPEN_ONLINE_STATUSES.includes(o.status)).length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">Nothing yet.</p>
                ) : (
                  <ul className="mt-2 divide-y divide-slate-100 text-xs">
                    {onlineOrders
                      .filter((o) => !OPEN_ONLINE_STATUSES.includes(o.status))
                      .map((o) => {
                        const refundDue =
                          (o.status === "REJECTED" || o.status === "CANCELLED") &&
                          o.paymentStatus === "PAID";
                        return (
                          <li key={o.id} className="flex items-center justify-between gap-2 py-2">
                            <div>
                              <p className="font-bold text-slate-900">
                                {o.orderNumber} • {o.customerName}
                              </p>
                              <p
                                className={`text-[11px] font-semibold ${
                                  o.status === "COMPLETED" ? "text-emerald-700" : "text-red-600"
                                }`}
                              >
                                {o.status}
                                {o.rejectionReason ? ` — ${o.rejectionReason}` : ""}
                              </p>
                              {refundDue && (
                                <p className="text-[11px] font-extrabold text-amber-700">
                                  Refund due via {o.paymentMethod.replace("_", " ")} ({o.paymentTrxId})
                                </p>
                              )}
                            </div>
                            <span className="font-extrabold text-slate-900">
                              ৳{o.totalAmount.toLocaleString()}
                            </span>
                          </li>
                        );
                      })}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: PRINTABLE TABLE QR CODE GENERATOR ==================== */}
        {activeTab === "TABLES" && (
          <div className="space-y-6">
            {/* Add New Table Bar */}
            <form
              onSubmit={handleAddTable}
              className="rounded-3xl bg-white p-5 shadow-sm border border-slate-200 no-print"
            >
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Add New Dining Table & Generate Unique QR Code
                  </h2>
                  <p className="text-xs text-slate-500">
                    Each table gets a dedicated URL{" "}
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">
                      /r/{restaurant.slug}/table/[TableNo]?k=[secret]
                    </code>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  <Printer className="h-4 w-4" />
                  <span>Print All Table QR Tent Cards</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                <input
                  type="text"
                  required
                  value={newTableNo}
                  onChange={(e) => setNewTableNo(e.target.value)}
                  placeholder="Table Code (e.g. T5, VIP-2)"
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-bold"
                />
                <input
                  type="text"
                  value={newTableName}
                  onChange={(e) => setNewTableName(e.target.value)}
                  placeholder="Display Name (e.g. Garden Table 5)"
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs"
                />
                <select
                  value={newTableZone}
                  onChange={(e) => setNewTableZone(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-semibold"
                >
                  <option value="Main Hall">Main Hall</option>
                  <option value="VIP Lounge">VIP Lounge</option>
                  <option value="Rooftop">Rooftop</option>
                  <option value="Outdoor Patio">Outdoor Patio</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={newTableCap}
                  onChange={(e) => setNewTableCap(e.target.value)}
                  placeholder="Seats (4)"
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-amber-500 hover:bg-amber-400 py-2.5 text-xs font-extrabold text-slate-950 shadow"
                >
                  + Generate Table QR
                </button>
              </div>
            </form>

            {/* Printable QR Tent Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {tables.map((tbl) => {
                const qrDataUrl = qrMap[tbl.tableNumber];
                const tablePath = tablePathFor(restaurant.slug, tbl);

                return (
                  <div
                    key={tbl.id}
                    className="rounded-3xl bg-white p-5 shadow-md border-2 border-slate-900 flex flex-col justify-between"
                  >
                    <div className="text-center border-b pb-3">
                      <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-600">
                        SCAN TO ORDER & PAY AT TABLE
                      </span>
                      <h3 className="mt-0.5 text-lg font-extrabold text-slate-900">
                        {restaurant.name}
                      </h3>
                      <div className="mt-2 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-1 text-sm font-extrabold text-amber-400">
                        <span>TABLE {tbl.tableNumber}</span>
                        <span className="text-xs font-normal text-slate-300">
                          • {tbl.zone} ({tbl.capacity} Seats)
                        </span>
                      </div>
                    </div>

                    <div className="my-4 text-center">
                      <div className="mx-auto inline-block rounded-2xl border-2 border-slate-200 p-3 bg-white shadow-sm">
                        {qrDataUrl ? (
                          <img
                            src={qrDataUrl}
                            alt={`QR for ${tbl.tableNumber}`}
                            className="h-44 w-44 mx-auto"
                          />
                        ) : (
                          <div className="h-44 w-44 flex items-center justify-center">
                            <QrCode className="h-10 w-10 text-slate-300" />
                          </div>
                        )}
                      </div>
                      <p className="mt-2 text-[11px] font-semibold text-slate-600">
                        1. Scan QR with Phone Camera • 2. Order Menu • 3. Pay Bill
                      </p>
                      <div className="mt-1.5 flex flex-wrap justify-center gap-1 text-[10px] font-bold">
                        <span className="rounded bg-[#E2136E]/10 text-[#E2136E] px-2 py-0.5">
                          bKash
                        </span>
                        <span className="rounded bg-[#F7941D]/10 text-[#d97706] px-2 py-0.5">
                          Nagad
                        </span>
                        <span className="rounded bg-emerald-100 text-emerald-800 px-2 py-0.5">
                          Bangla QR
                        </span>
                        <span className="rounded bg-blue-100 text-blue-800 px-2 py-0.5">
                          Visa/Mastercard
                        </span>
                      </div>
                    </div>

                    {/* Actions (Hidden when printing) */}
                    <div className="border-t pt-3 space-y-2 no-print">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500">Live Status:</span>
                        <span
                          className={`font-extrabold ${
                            tbl.status === "AVAILABLE"
                              ? "text-emerald-600"
                              : "text-amber-600"
                          }`}
                        >
                          {tbl.status}
                        </span>
                      </div>

                      <div className="flex gap-2">
                        <Link
                          href={tablePath}
                          target="_blank"
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 hover:bg-slate-800 py-2.5 text-xs font-bold text-white"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>Simulate Scan</span>
                        </Link>

                        {qrDataUrl && (
                          <a
                            href={qrDataUrl}
                            download={`${restaurant.slug}-table-${tbl.tableNumber}-qr.png`}
                            className="inline-flex items-center justify-center rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            title="Download QR PNG"
                          >
                            <Download className="h-4 w-4" />
                          </a>
                        )}

                        <button
                          onClick={() => handleDeleteTable(tbl.id)}
                          className="inline-flex items-center justify-center rounded-xl border border-red-200 px-3 py-2.5 text-xs text-red-600 hover:bg-red-50"
                          title="Delete Table"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: MENU & CATEGORY BUILDER ==================== */}
        {activeTab === "MENU" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 4 Cols: Add Category & Dish Form */}
            <div className="lg:col-span-4 space-y-5">
              <form
                onSubmit={handleAddCategory}
                className="rounded-3xl bg-white p-5 shadow-sm border border-slate-200 space-y-3"
              >
                <h3 className="text-sm font-extrabold text-slate-900">
                  1. Add Menu Category
                </h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="e.g. Sizzling Steaks & Seafood"
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
                  >
                    + Add
                  </button>
                </div>
              </form>

              <form
                onSubmit={handleAddMenuItem}
                className="rounded-3xl bg-white p-5 shadow-sm border border-slate-200 space-y-3"
              >
                <h3 className="text-sm font-extrabold text-slate-900">
                  2. Add New Dish to QR Menu
                </h3>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Dish Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    placeholder="e.g. Shahi Mutton Rezala"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Category *
                    </label>
                    <select
                      value={newItemCategory}
                      onChange={(e) => setNewItemCategory(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Price (৳ BDT) *
                    </label>
                    <input
                      type="number"
                      required
                      value={newItemPrice}
                      onChange={(e) => setNewItemPrice(e.target.value)}
                      placeholder="450"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={newItemDesc}
                    onChange={(e) => setNewItemDesc(e.target.value)}
                    placeholder="Rich yogurt and cashew gravy cooked with aromatic spices..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Photo URL (Optional)
                    </label>
                    <input
                      type="url"
                      value={newItemImage}
                      onChange={(e) => setNewItemImage(e.target.value)}
                      placeholder="https://images.unsplash.com/..."
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Prep Time (Mins)
                    </label>
                    <input
                      type="number"
                      value={newItemPrep}
                      onChange={(e) => setNewItemPrep(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-4 pt-1 text-xs">
                  <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={newItemPopular}
                      onChange={(e) => setNewItemPopular(e.target.checked)}
                    />
                    <span>★ Mark Popular</span>
                  </label>

                  <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={newItemSpicy}
                      onChange={(e) => setNewItemSpicy(e.target.checked)}
                    />
                    <span>🌶️ Spicy Dish</span>
                  </label>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 py-3 text-xs font-extrabold text-slate-950 shadow"
                >
                  + Publish Dish to Table QR Menu
                </button>
              </form>
            </div>

            {/* Right 8 Cols: Current Menu Items */}
            <div className="lg:col-span-8 space-y-3">
              <h2 className="text-lg font-extrabold text-slate-900">
                Active Menu Items ({menuItems.length})
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {menuItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex gap-3 rounded-3xl bg-white p-3.5 shadow-sm border border-slate-200"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-20 w-20 rounded-2xl object-cover shrink-0 bg-slate-100"
                    />
                    <div className="flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-xs font-extrabold text-slate-900">
                            {item.name}
                          </h4>
                          <span className="text-xs font-extrabold text-amber-600">
                            ৳{item.price}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-1">
                          {item.description}
                        </p>
                      </div>

                      <div className="mt-2 flex items-center justify-between">
                        <button
                          onClick={() => handleToggleItemStock(item)}
                          className={`rounded-lg px-2.5 py-1 text-[10px] font-extrabold ${
                            item.isAvailable
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {item.isAvailable ? "● In Stock" : "○ Sold Out"}
                        </button>

                        <button
                          onClick={() => handleDeleteMenuItem(item.id)}
                          className="text-slate-400 hover:text-red-600 p-1"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 4: WAITER SERVICE REQUESTS ==================== */}
        {activeTab === "REQUESTS" && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900">
              Customer Table Service Bell Requests
            </h2>
            {serviceRequests.length === 0 ? (
              <div className="rounded-3xl bg-white p-8 text-center border border-slate-200">
                <BellRing className="mx-auto h-10 w-10 text-slate-300" />
                <p className="mt-2 text-sm font-bold text-slate-700">
                  No table calls yet
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {serviceRequests.map((sr) => (
                  <div
                    key={sr.id}
                    className={`rounded-3xl p-4 border-2 bg-white flex items-center justify-between gap-4 ${
                      sr.status === "RESOLVED"
                        ? "border-slate-200 opacity-60"
                        : "border-amber-400 shadow-sm"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-extrabold text-amber-400">
                          Table {sr.tableNumber}
                        </span>
                        <span className="text-xs font-extrabold text-slate-800">
                          {sr.type.replace("_", " ")}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600">
                        {sr.message}
                      </p>
                    </div>

                    {sr.status !== "RESOLVED" ? (
                      <button
                        onClick={() => handleResolveRequest(sr.id, "RESOLVED")}
                        className="shrink-0 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white shadow"
                      >
                        Resolve ✓
                      </button>
                    ) : (
                      <span className="text-xs font-bold text-emerald-700">
                        Resolved
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 5: BANGLADESHI PAYMENT GATEWAYS & SETTINGS ==================== */}
        {activeTab === "SETTINGS" && (
          <form
            onSubmit={handleSaveSettings}
            className="max-w-3xl rounded-3xl bg-white p-6 shadow-sm border border-slate-200 space-y-6"
          >
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Bangladeshi Payment Gateways & Tax Configuration
              </h2>
              <p className="text-xs text-slate-500">
                Configure merchant accounts for bKash, Nagad, Rocket, Bangla QR,
                SSLCommerz, VAT & Guest Wi-Fi
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#E2136E] mb-1">
                  bKash Merchant Account Number
                </label>
                <input
                  type="text"
                  value={bkashNo}
                  onChange={(e) => setBkashNo(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#F7941D] mb-1">
                  Nagad Merchant Account Number
                </label>
                <input
                  type="text"
                  value={nagadNo}
                  onChange={(e) => setNagadNo(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#8C3494] mb-1">
                  DBBL Rocket Merchant Number
                </label>
                <input
                  type="text"
                  value={rocketNo}
                  onChange={(e) => setRocketNo(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-emerald-700 mb-1">
                  Bangla QR Merchant ID (NPSB)
                </label>
                <input
                  type="text"
                  value={banglaQrId}
                  onChange={(e) => setBanglaQrId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-blue-800 mb-1">
                  SSLCommerz Store ID (Cards & NetBanking)
                </label>
                <input
                  type="text"
                  value={sslStoreId}
                  onChange={(e) => setSslStoreId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold"
                />
              </div>
            </div>

            <div className="border-t pt-4 grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Govt. VAT (%)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={vatPct}
                  onChange={(e) => setVatPct(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Service Charge (%)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={scPct}
                  onChange={(e) => setScPct(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Guest Wi-Fi SSID
                </label>
                <input
                  type="text"
                  value={wifiName}
                  onChange={(e) => setWifiName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Wi-Fi Password
                </label>
                <input
                  type="text"
                  value={wifiPass}
                  onChange={(e) => setWifiPass(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            {/* Online ordering: pickup & delivery */}
            <div className="border-t pt-5 space-y-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 text-amber-500" />
                  Online Ordering (Pickup & Delivery)
                </h3>
                <p className="text-xs text-slate-500">
                  Let people outside the restaurant order from{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">/r/{restaurant.slug}/order</code>.
                  Every order waits for you to accept it.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    label: "Pickup / Takeaway",
                    sub: "Customer collects from the counter",
                    checked: pickupEnabled,
                    set: setPickupEnabled,
                  },
                  {
                    label: "Home Delivery",
                    sub: "You deliver to the customer",
                    checked: deliveryEnabled,
                    set: setDeliveryEnabled,
                  },
                  {
                    label: "Pause All Online Orders",
                    sub: "Busy hours or closed for the day",
                    checked: onlinePaused,
                    set: setOnlinePaused,
                  },
                ].map((opt) => (
                  <label
                    key={opt.label}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-2xl border-2 p-3 transition ${
                      opt.checked ? "border-slate-900 bg-slate-50" : "border-slate-200"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={opt.checked}
                      onChange={(e) => opt.set(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      <span className="block text-xs font-extrabold text-slate-900">{opt.label}</span>
                      <span className="block text-[11px] text-slate-500">{opt.sub}</span>
                    </span>
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Pickup Ready In (min)</label>
                  <input
                    type="number"
                    min={5}
                    max={240}
                    value={pickupEta}
                    onChange={(e) => setPickupEta(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Delivery Time (min)</label>
                  <input
                    type="number"
                    min={10}
                    max={300}
                    value={deliveryEta}
                    onChange={(e) => setDeliveryEta(e.target.value)}
                    disabled={!deliveryEnabled}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Delivery Fee (৳)</label>
                  <input
                    type="number"
                    min={0}
                    value={deliveryFee}
                    onChange={(e) => setDeliveryFee(e.target.value)}
                    disabled={!deliveryEnabled}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Min. Delivery Order (৳)</label>
                  <input
                    type="number"
                    min={0}
                    value={deliveryMinOrder}
                    onChange={(e) => setDeliveryMinOrder(e.target.value)}
                    disabled={!deliveryEnabled}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Free Delivery Above (৳, 0 = never)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={freeDeliveryAbove}
                    onChange={(e) => setFreeDeliveryAbove(e.target.value)}
                    disabled={!deliveryEnabled}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold disabled:bg-slate-100"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Delivery Area (shown to customers)
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    value={deliveryAreaNote}
                    onChange={(e) => setDeliveryAreaNote(e.target.value)}
                    disabled={!deliveryEnabled}
                    placeholder="e.g. We deliver within Banani, Gulshan & Mohakhali"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm disabled:bg-slate-100"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="rounded-2xl bg-slate-900 hover:bg-slate-800 px-6 py-3.5 text-xs font-extrabold text-white shadow-lg"
            >
              Save Payment & Restaurant Settings
            </button>
          </form>
        )}
      </main>
    </div>
  );
}

export default function RestaurantDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
          Loading Dashboard...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}

