"use client";

/**
 * Remembers a customer's recent online orders (and their checkout details) on
 * their own device, so they can get back to the tracking page without an account.
 * All access is guarded: storage can be unavailable in private browsing.
 */

export interface SavedOnlineOrder {
  id: string;
  token: string;
  orderNumber: string;
  fulfillmentType: "PICKUP" | "DELIVERY";
  totalAmount: number;
  createdAt: string;
}

export interface SavedCustomerDetails {
  name: string;
  phone: string;
  address: string;
}

const ordersKey = (slug: string) => `dineqr:online-orders:${slug}`;
const DETAILS_KEY = "dineqr:customer-details";
const MAX_SAVED = 10;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: remembering orders is only a convenience.
  }
}

export function loadSavedOrders(slug: string): SavedOnlineOrder[] {
  const list = read<SavedOnlineOrder[]>(ordersKey(slug), []);
  return Array.isArray(list) ? list : [];
}

export function saveOrder(slug: string, order: SavedOnlineOrder) {
  const rest = loadSavedOrders(slug).filter((o) => o.id !== order.id);
  write(ordersKey(slug), [order, ...rest].slice(0, MAX_SAVED));
}

export function loadCustomerDetails(): SavedCustomerDetails {
  return { name: "", phone: "", address: "", ...read<Partial<SavedCustomerDetails>>(DETAILS_KEY, {}) };
}

export function saveCustomerDetails(details: SavedCustomerDetails) {
  write(DETAILS_KEY, details);
}

export function trackingPath(slug: string, id: string, token: string) {
  return `/r/${encodeURIComponent(slug)}/order/${encodeURIComponent(id)}?t=${encodeURIComponent(token)}`;
}
