import { z } from "zod";

const trimmed = (max: number) => z.string().trim().max(max);
const phone = z
  .string()
  .trim()
  .regex(/^[+\d][\d\s-]{5,19}$/, "Enter a valid phone number");
const optionalPhone = z.union([z.literal(""), phone]).optional();
const imageUrl = z.union([z.literal(""), z.url({ protocol: /^https?$/ }).max(2000)]).optional();
const money = z.number().finite().min(0).max(10_000_000);

export const PAYMENT_METHODS = [
  "BKASH",
  "NAGAD",
  "ROCKET",
  "UPAY",
  "BANGLA_QR",
  "SSLCOMMERZ_CARD",
  "DIGITAL_WALLET",
  "CASH",
] as const;

export const ORDER_STATUSES = ["PENDING", "PREPARING", "READY", "SERVED", "CANCELLED"] as const;

export const SERVICE_REQUEST_TYPES = [
  "CALL_WAITER",
  "WATER",
  "CUTLERY_NAPKINS",
  "CLEAN_TABLE",
  "BRING_BILL",
  "CUSTOM",
] as const;

// ---------- Auth ----------
export const registerSchema = z.object({
  name: trimmed(100).min(2, "Restaurant name is required"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{0,60}$/, "Slug may only contain letters, numbers and dashes")
    .optional(),
  description: trimmed(500).optional(),
  address: trimmed(200).min(3, "Address is required"),
  phone,
  email: z.email("Enter a valid email").trim().toLowerCase().max(254),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  bkashNumber: optionalPhone,
  nagadNumber: optionalPhone,
});

export const loginSchema = z.object({
  email: z.email("Enter a valid email").trim().toLowerCase().max(254),
  password: z.string().min(1, "Password is required").max(128),
});

// ---------- Restaurant settings ----------
export const settingsSchema = z.object({
  name: trimmed(100).min(2).optional(),
  description: trimmed(500).optional(),
  address: trimmed(200).min(3).optional(),
  phone: phone.optional(),
  vatPercentage: z.number().min(0).max(100).optional(),
  serviceChargePercentage: z.number().min(0).max(100).optional(),
  wifiName: trimmed(64).optional(),
  wifiPassword: trimmed(64).optional(),
  // Online ordering (pickup & delivery)
  pickupEnabled: z.boolean().optional(),
  deliveryEnabled: z.boolean().optional(),
  onlineOrdersPaused: z.boolean().optional(),
  deliveryFee: money.max(10_000).optional(),
  deliveryMinOrder: money.max(100_000).optional(),
  freeDeliveryAbove: money.max(1_000_000).optional(),
  deliveryAreaNote: trimmed(300).optional(),
  pickupEtaMinutes: z.number().int().min(5).max(240).optional(),
  deliveryEtaMinutes: z.number().int().min(10).max(300).optional(),
  paymentConfig: z
    .object({
      bkashEnabled: z.boolean(),
      bkashMerchantNumber: trimmed(32),
      nagadEnabled: z.boolean(),
      nagadMerchantNumber: trimmed(32),
      rocketEnabled: z.boolean(),
      rocketMerchantNumber: trimmed(32),
      upayEnabled: z.boolean(),
      upayMerchantNumber: trimmed(32),
      banglaQrEnabled: z.boolean(),
      banglaQrMerchantId: trimmed(64),
      banglaQrBankName: trimmed(100),
      sslcommerzEnabled: z.boolean(),
      sslcommerzStoreId: trimmed(64),
      digitalWalletEnabled: z.boolean(),
      cashEnabled: z.boolean(),
    })
    .partial()
    .strict()
    .optional(),
});

// ---------- Menu ----------
export const categoryCreateSchema = z.object({
  entity: z.literal("category"),
  name: trimmed(60).min(1, "Category name is required"),
  icon: trimmed(30).optional(),
});

const menuItemFields = {
  categoryId: z.string().min(1, "Category is required"),
  name: trimmed(120).min(1, "Dish name is required"),
  description: trimmed(500).optional(),
  price: money.positive("Price must be greater than 0"),
  imageUrl,
  isAvailable: z.boolean().optional(),
  isPopular: z.boolean().optional(),
  isSpicy: z.boolean().optional(),
  prepTimeMinutes: z.number().int().min(1).max(240).optional(),
  dietaryTags: z.array(trimmed(30).min(1)).max(10).optional(),
};

export const menuItemCreateSchema = z.object({
  entity: z.literal("item").optional(),
  ...menuItemFields,
});

export const menuItemUpdateSchema = z.object({
  id: z.string().min(1),
  updates: z.object(menuItemFields).partial().strict(),
});

// ---------- Tables ----------
export const tableCreateSchema = z.object({
  tableNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{1,20}$/, "Table number may only contain letters, numbers and dashes"),
  displayName: trimmed(60).optional(),
  capacity: z.number().int().min(1).max(50).optional(),
  zone: trimmed(40).optional(),
});

// ---------- Customer actions (authorized by the table's QR token) ----------
const tableToken = z.string().trim().min(8, "Missing table QR token").max(100);

export const placeOrderSchema = z.object({
  tableToken,
  customerName: trimmed(60).optional(),
  customerPhone: optionalPhone,
  guestCount: z.number().int().min(1).max(50).optional(),
  specialNote: trimmed(300).optional(),
  items: z
    .array(
      z.object({
        menuItemId: z.string().min(1),
        quantity: z.number().int().min(1).max(50),
        spiceLevel: trimmed(20).optional(),
        notes: trimmed(200).optional(),
      })
    )
    .min(1, "Add at least one dish")
    .max(50),
});

export const orderStatusSchema = z.object({
  orderId: z.string().min(1),
  status: z.enum(ORDER_STATUSES),
});

export const serviceRequestCreateSchema = z.object({
  tableToken,
  type: z.enum(SERVICE_REQUEST_TYPES),
  message: trimmed(300).optional(),
});

export const serviceRequestStatusSchema = z.object({
  requestId: z.string().min(1),
  status: z.enum(["PENDING", "ACKNOWLEDGED", "RESOLVED"]),
});

// ---------- Online ordering: pickup & delivery (public, no table token) ----------
export const FULFILLMENT_TYPES = ["PICKUP", "DELIVERY"] as const;

export const ONLINE_ORDER_STATUSES = [
  "PENDING",
  "PREPARING",
  "READY",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
  "REJECTED",
  "CANCELLED",
] as const;

const orderLines = z
  .array(
    z.object({
      menuItemId: z.string().min(1),
      quantity: z.number().int().min(1).max(50),
      spiceLevel: trimmed(20).optional(),
      notes: trimmed(200).optional(),
    })
  )
  .min(1, "Add at least one dish")
  .max(50);

export const onlineOrderSchema = z
  .object({
    slug: z.string().trim().min(1).max(80),
    fulfillmentType: z.enum(FULFILLMENT_TYPES),
    customerName: trimmed(60).min(2, "Please enter your name"),
    customerPhone: phone,
    deliveryAddress: trimmed(300).optional(),
    deliveryNote: trimmed(200).optional(),
    specialNote: trimmed(300).optional(),
    paymentMethod: z.enum(PAYMENT_METHODS),
    items: orderLines,
  })
  .refine(
    (v) => v.fulfillmentType !== "DELIVERY" || (v.deliveryAddress?.length ?? 0) >= 8,
    { message: "Please enter your full delivery address", path: ["deliveryAddress"] }
  );

export const onlineOrderStatusSchema = z.object({
  orderId: z.string().min(1),
  status: z.enum(ONLINE_ORDER_STATUSES),
  rejectionReason: trimmed(200).optional(),
  /** Minutes until ready (pickup) or delivered (delivery). Only used when accepting. */
  etaMinutes: z.number().int().min(5).max(300).optional(),
});

const trackingToken = z.string().trim().min(8).max(100);

export const onlineOrderCancelSchema = z.object({
  orderId: z.string().min(1),
  token: trackingToken,
});

/** A guest pays via tableToken; staff settle a tab via sessionId. */
export const paymentSchema = z
  .object({
    tableToken: tableToken.optional(),
    sessionId: z.string().min(1).optional(),
    paymentMethod: z.enum(PAYMENT_METHODS),
    tipAmount: money.max(1_000_000).optional(),
    splitCount: z.number().int().min(1).max(12).optional(),
    customerPhone: optionalPhone,
  })
  .refine((v) => v.tableToken || v.sessionId, "tableToken or sessionId is required");
