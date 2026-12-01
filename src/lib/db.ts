import { randomUUID, timingSafeEqual } from "crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "./prisma";
import { HttpError } from "./http";
import { hashPassword, verifyPassword } from "./auth";
import type {
  OnlineOrderStatus,
  OrderStatus,
  PaymentGatewayConfig,
  PaymentMethodType,
} from "./types";
import type {
  menuItemCreateSchema,
  menuItemUpdateSchema,
  onlineOrderSchema,
  placeOrderSchema,
  registerSchema,
  settingsSchema,
  tableCreateSchema,
} from "./validation";

type Tx = Prisma.TransactionClient;

/**
 * Interactive transaction with timeouts sized for serverless: Prisma's 5s default
 * is easy to hit on a cold start or when the database is in another region.
 */
function transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return prisma.$transaction(fn, { maxWait: 10_000, timeout: 20_000 });
}

/**
 * Midnight "today" in the restaurant's timezone, as a UTC instant.
 * Servers (e.g. Vercel) run on UTC, so a plain setHours(0) would start the day at 6 AM in Dhaka.
 */
function startOfTodayInAppTimezone(timeZone = process.env.APP_TIMEZONE || "Asia/Dhaka"): Date {
  const now = new Date();
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(now)
      .map((p) => [p.type, Number(p.value)])
  );
  // Offset of the timezone from UTC at this moment, in ms (Dhaka: +6h).
  const wallClockAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  const offsetMs = wallClockAsUtc - Math.floor(now.getTime() / 1000) * 1000;
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day) - offsetMs);
}

// ---------------------------------------------------------------------------
// Field selections: what each audience is allowed to see
// ---------------------------------------------------------------------------

/** Restaurant fields that guests may see. Never includes email or passwordHash. */
const publicRestaurantSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  address: true,
  phone: true,
  currency: true,
  vatPercentage: true,
  serviceChargePercentage: true,
  wifiName: true,
  wifiPassword: true,
  paymentConfig: true,
  createdAt: true,
  pickupEnabled: true,
  deliveryEnabled: true,
  onlineOrdersPaused: true,
  deliveryFee: true,
  deliveryMinOrder: true,
  freeDeliveryAbove: true,
  deliveryAreaNote: true,
  pickupEtaMinutes: true,
  deliveryEtaMinutes: true,
} satisfies Prisma.RestaurantSelect;

/** What people ordering from outside may see: no Wi-Fi password, since they are not on site. */
const { wifiName: _wifiName, wifiPassword: _wifiPassword, ...storefrontRestaurantSelect } =
  publicRestaurantSelect;

const ownerRestaurantSelect = {
  ...publicRestaurantSelect,
  email: true,
} satisfies Prisma.RestaurantSelect;

/** Table fields that guests may see. Never includes qrToken. */
const publicTableSelect = {
  id: true,
  restaurantId: true,
  tableNumber: true,
  displayName: true,
  capacity: true,
  zone: true,
  status: true,
} satisfies Prisma.DiningTableSelect;

const orderInclude = { items: true } satisfies Prisma.OrderInclude;

const sessionWithOrdersInclude = {
  orders: { include: orderInclude, orderBy: { createdAt: "asc" } },
} satisfies Prisma.TableSessionInclude;

const OPEN_SESSION_STATUSES = ["ACTIVE", "BILL_REQUESTED"];

const OPEN_ONLINE_STATUSES: OnlineOrderStatus[] = [
  "PENDING",
  "PREPARING",
  "READY",
  "OUT_FOR_DELIVERY",
];

const PAYMENT_METHOD_FLAG: Record<PaymentMethodType, keyof PaymentGatewayConfig> = {
  BKASH: "bkashEnabled",
  NAGAD: "nagadEnabled",
  ROCKET: "rocketEnabled",
  UPAY: "upayEnabled",
  BANGLA_QR: "banglaQrEnabled",
  SSLCOMMERZ_CARD: "sslcommerzEnabled",
  DIGITAL_WALLET: "digitalWalletEnabled",
  CASH: "cashEnabled",
};

const TRX_PREFIX: Record<PaymentMethodType, string> = {
  BKASH: "BKS",
  NAGAD: "NGD",
  ROCKET: "RKT",
  UPAY: "UPY",
  BANGLA_QR: "BQR",
  SSLCOMMERZ_CARD: "SSL",
  DIGITAL_WALLET: "WLT",
  CASH: "CSH",
};

const DEFAULT_DISH_IMAGE =
  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

function newTrxId(method: PaymentMethodType): string {
  return `${TRX_PREFIX[method]}${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
}

function tokensMatch(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Serialises concurrent writes to the same table (e.g. two phones ordering at once). */
async function lockTable(tx: Tx, tableId: string) {
  await tx.$queryRaw`SELECT id FROM "DiningTable" WHERE id = ${tableId} FOR UPDATE`;
}

async function findTableByToken(tx: Tx, token: string) {
  const table = await tx.diningTable.findUnique({
    where: { qrToken: token },
    include: { restaurant: true },
  });
  if (!table) {
    throw new HttpError(403, "This table QR code is not valid. Please scan the code on your table.");
  }
  return table;
}

/** Recomputes subtotal / VAT / service charge / total from non-cancelled orders. */
async function recalcSession(tx: Tx, sessionId: string) {
  const session = await tx.tableSession.findUniqueOrThrow({
    where: { id: sessionId },
    include: { restaurant: { select: { vatPercentage: true, serviceChargePercentage: true } } },
  });
  const agg = await tx.order.aggregate({
    where: { sessionId, status: { not: "CANCELLED" } },
    _sum: { subtotal: true },
  });
  const subtotal = agg._sum.subtotal ?? 0;
  const vatAmount = Math.round((subtotal * session.restaurant.vatPercentage) / 100);
  const serviceChargeAmount = Math.round(
    (subtotal * session.restaurant.serviceChargePercentage) / 100
  );
  const totalAmount = Math.max(
    0,
    subtotal + vatAmount + serviceChargeAmount + session.tipAmount - session.discountAmount
  );
  return tx.tableSession.update({
    where: { id: sessionId },
    data: { subtotal, vatAmount, serviceChargeAmount, totalAmount },
    include: sessionWithOrdersInclude,
  });
}

function isUniqueViolation(err: unknown, field?: string): boolean {
  if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== "P2002") {
    return false;
  }
  if (!field) return true;
  const target = err.meta?.target;
  return Array.isArray(target) ? target.includes(field) : String(target ?? "").includes(field);
}

// ---------------------------------------------------------------------------
// Public restaurant directory
// ---------------------------------------------------------------------------

export async function listPublicRestaurants() {
  return prisma.restaurant.findMany({
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      address: true,
      pickupEnabled: true,
      deliveryEnabled: true,
      onlineOrdersPaused: true,
    },
    orderBy: { createdAt: "asc" },
  });
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

// Compared against when the email is unknown, so a login takes the same time either way.
let dummyHash: Promise<string> | null = null;

export async function authenticateRestaurant(email: string, password: string) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { email },
    select: { id: true, slug: true, passwordHash: true },
  });
  dummyHash ??= hashPassword(randomUUID());
  const ok = await verifyPassword(password, restaurant?.passwordHash ?? (await dummyHash));
  return ok && restaurant ? { id: restaurant.id, slug: restaurant.slug } : null;
}

export async function registerRestaurant(input: z.infer<typeof registerSchema>) {
  const passwordHash = await hashPassword(input.password);
  const baseSlug = slugify(input.slug || input.name) || `restaurant-${Date.now()}`;

  let slug = baseSlug;
  for (let attempt = 0; await prisma.restaurant.findUnique({ where: { slug } }); attempt++) {
    if (attempt > 20) throw new HttpError(409, "Please choose a different restaurant URL slug.");
    slug = `${baseSlug}-${Math.floor(100 + Math.random() * 900)}`;
  }

  try {
    return await transaction(async (tx) => {
      const restaurant = await tx.restaurant.create({
        data: {
          name: input.name,
          slug,
          description:
            input.description ||
            `Welcome to ${input.name}! Scan your table QR code to browse our menu, order directly to the kitchen, and pay your bill via bKash, Nagad, Bangla QR, or Card.`,
          address: input.address,
          phone: input.phone,
          email: input.email,
          passwordHash,
          wifiName: `${input.name.split(" ")[0]}_Guest_WiFi`,
          wifiPassword: "welcome123",
          paymentConfig: {
            bkashEnabled: true,
            bkashMerchantNumber: input.bkashNumber || input.phone,
            nagadEnabled: true,
            nagadMerchantNumber: input.nagadNumber || input.phone,
            rocketEnabled: true,
            rocketMerchantNumber: input.phone,
            upayEnabled: true,
            upayMerchantNumber: input.phone,
            banglaQrEnabled: true,
            banglaQrMerchantId: "",
            banglaQrBankName: "Bangla QR (NPSB Interoperable)",
            sslcommerzEnabled: true,
            sslcommerzStoreId: "",
            digitalWalletEnabled: true,
            cashEnabled: true,
          } satisfies PaymentGatewayConfig,
        },
        select: ownerRestaurantSelect,
      });

      const [mains, grill, drinks] = await Promise.all(
        [
          { name: "Signature Mains & Platters", icon: "crown", sortOrder: 1 },
          { name: "Appetizers & Grills", icon: "flame", sortOrder: 2 },
          { name: "Beverages & Desserts", icon: "cup-soda", sortOrder: 3 },
        ].map((c) => tx.category.create({ data: { ...c, restaurantId: restaurant.id } }))
      );

      await tx.menuItem.createMany({
        data: [
          {
            categoryId: mains.id,
            name: "Chef's Special Signature Biriyani",
            description: "Fragrant basmati rice cooked with premium spices, tender meat, and saffron.",
            price: 450,
            imageUrl:
              "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80",
            isPopular: true,
            prepTimeMinutes: 15,
            dietaryTags: ["Halal", "Bestseller"],
          },
          {
            categoryId: grill.id,
            name: "Smoky Charcoal Chicken Tikka",
            description: "Juicy marinated chicken grilled over live charcoal served with mint chutney.",
            price: 380,
            imageUrl:
              "https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=800&q=80",
            isPopular: true,
            isSpicy: true,
            prepTimeMinutes: 15,
            dietaryTags: ["Halal", "Spicy"],
          },
          {
            categoryId: drinks.id,
            name: "Chilled Spiced Mint Borhani",
            description: "Refreshing house-made yogurt drink with mint and roasted cumin.",
            price: 100,
            imageUrl:
              "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80",
            isPopular: true,
            prepTimeMinutes: 5,
            dietaryTags: ["House Special"],
          },
        ].map((item) => ({ ...item, restaurantId: restaurant.id })),
      });

      await tx.diningTable.createMany({
        data: [1, 2, 3, 4].map((i) => ({
          restaurantId: restaurant.id,
          tableNumber: `T${i}`,
          displayName: `Table 0${i}`,
          capacity: i === 3 ? 6 : 4,
          zone: "Main Hall",
        })),
      });

      return restaurant;
    });
  } catch (err) {
    if (isUniqueViolation(err, "email")) {
      throw new HttpError(409, "An account with this email already exists. Please sign in.");
    }
    if (isUniqueViolation(err, "slug")) {
      throw new HttpError(409, "That restaurant URL slug is taken. Please choose another.");
    }
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Owner dashboard
// ---------------------------------------------------------------------------

export async function getDashboardData(restaurantId: string) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: ownerRestaurantSelect,
  });
  if (!restaurant) return null;

  const startOfDay = startOfTodayInAppTimezone();

  // Open tabs plus everything from today; older history belongs in reports.
  const sessionFilter: Prisma.TableSessionWhereInput = {
    restaurantId,
    OR: [{ status: { in: OPEN_SESSION_STATUSES } }, { startedAt: { gte: startOfDay } }],
  };

  const [categories, menuItems, tables, sessions, orders, serviceRequests, onlineOrders] = await Promise.all([
    prisma.category.findMany({ where: { restaurantId }, orderBy: { sortOrder: "asc" } }),
    prisma.menuItem.findMany({ where: { restaurantId }, orderBy: { createdAt: "asc" } }),
    prisma.diningTable.findMany({ where: { restaurantId }, orderBy: { createdAt: "asc" } }),
    prisma.tableSession.findMany({
      where: sessionFilter,
      include: sessionWithOrdersInclude,
      orderBy: { startedAt: "desc" },
    }),
    prisma.order.findMany({
      where: { restaurantId, session: sessionFilter },
      include: orderInclude,
      orderBy: { createdAt: "desc" },
    }),
    prisma.serviceRequest.findMany({
      where: {
        restaurantId,
        OR: [{ status: { not: "RESOLVED" } }, { createdAt: { gte: startOfDay } }],
      },
      orderBy: { createdAt: "desc" },
    }),
    // Open pickup/delivery orders plus everything placed today.
    prisma.onlineOrder.findMany({
      where: {
        restaurantId,
        OR: [{ status: { in: OPEN_ONLINE_STATUSES } }, { createdAt: { gte: startOfDay } }],
      },
      include: { items: true },
      omit: { trackingToken: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return {
    restaurant,
    categories,
    menuItems,
    tables,
    sessions,
    orders,
    serviceRequests,
    onlineOrders,
  };
}

export async function updateRestaurantSettings(
  restaurantId: string,
  updates: z.infer<typeof settingsSchema>
) {
  const current = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: { paymentConfig: true },
  });
  if (!current) throw new HttpError(404, "Restaurant not found");

  const { paymentConfig, ...rest } = updates;
  return transaction(async (tx) => {
    const restaurant = await tx.restaurant.update({
      where: { id: restaurantId },
      data: {
        ...rest,
        ...(paymentConfig && {
          paymentConfig: { ...(current.paymentConfig as object), ...paymentConfig },
        }),
      },
      select: ownerRestaurantSelect,
    });
    // New VAT / service charge rates apply to tabs that are still open.
    if (updates.vatPercentage !== undefined || updates.serviceChargePercentage !== undefined) {
      const open = await tx.tableSession.findMany({
        where: { restaurantId, status: { in: OPEN_SESSION_STATUSES } },
        select: { id: true },
      });
      for (const s of open) await recalcSession(tx, s.id);
    }
    return restaurant;
  });
}

// ---------------------------------------------------------------------------
// Customer table view
// ---------------------------------------------------------------------------

/**
 * Anyone with the table URL may browse the menu. The running tab, the guest's
 * details and the ability to act are only available with the table's QR token.
 */
export async function getTableCustomerView(slug: string, tableNumber: string, token?: string | null) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { slug },
    select: publicRestaurantSelect,
  });
  if (!restaurant) throw new HttpError(404, "Restaurant not found");

  const table = await prisma.diningTable.findUnique({
    where: {
      restaurantId_tableNumber: { restaurantId: restaurant.id, tableNumber: tableNumber.toUpperCase() },
    },
    select: { ...publicTableSelect, qrToken: true, activeSessionId: true },
  });
  if (!table) throw new HttpError(404, `Table ${tableNumber} does not exist at this restaurant.`);

  const { qrToken, activeSessionId, ...publicTable } = table;
  const canAct = !!token && tokensMatch(token, qrToken);

  const [categories, menuItems] = await Promise.all([
    prisma.category.findMany({ where: { restaurantId: restaurant.id }, orderBy: { sortOrder: "asc" } }),
    prisma.menuItem.findMany({ where: { restaurantId: restaurant.id }, orderBy: { createdAt: "asc" } }),
  ]);

  let activeSession = null;
  let activeServiceRequests: Awaited<ReturnType<typeof prisma.serviceRequest.findMany>> = [];
  if (canAct) {
    if (activeSessionId) {
      activeSession = await prisma.tableSession.findFirst({
        where: { id: activeSessionId, status: { in: OPEN_SESSION_STATUSES } },
        include: sessionWithOrdersInclude,
      });
    }
    activeServiceRequests = await prisma.serviceRequest.findMany({
      where: {
        restaurantId: restaurant.id,
        tableNumber: publicTable.tableNumber,
        status: { not: "RESOLVED" },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  return {
    restaurant,
    table: publicTable,
    categories,
    menuItems,
    canOrder: canAct,
    activeSession,
    activeServiceRequests,
  };
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

export async function placeTableOrder(input: z.infer<typeof placeOrderSchema>) {
  return transaction(async (tx) => {
    const table = await findTableByToken(tx, input.tableToken);
    const restaurant = table.restaurant;
    await lockTable(tx, table.id);

    // Prices and names always come from the database, never from the client.
    const ids = [...new Set(input.items.map((i) => i.menuItemId))];
    const dishes = await tx.menuItem.findMany({
      where: { id: { in: ids }, restaurantId: restaurant.id },
    });
    const dishById = new Map(dishes.map((d) => [d.id, d]));
    for (const id of ids) {
      const dish = dishById.get(id);
      if (!dish) throw new HttpError(400, "One of the dishes in your cart is no longer on the menu.");
      if (!dish.isAvailable) throw new HttpError(409, `${dish.name} has just sold out. Please remove it.`);
    }

    // Re-read inside the lock so two simultaneous first orders share one session.
    const lockedTable = await tx.diningTable.findUniqueOrThrow({ where: { id: table.id } });
    let session = lockedTable.activeSessionId
      ? await tx.tableSession.findFirst({
          where: { id: lockedTable.activeSessionId, status: { in: OPEN_SESSION_STATUSES } },
        })
      : null;

    if (!session) {
      session = await tx.tableSession.create({
        data: {
          restaurantId: restaurant.id,
          tableId: table.id,
          tableNumber: table.tableNumber,
          customerName: input.customerName || "Valued Guest",
          customerPhone: input.customerPhone || "",
          guestCount: input.guestCount ?? 2,
        },
      });
    } else {
      session = await tx.tableSession.update({
        where: { id: session.id },
        data: {
          ...(input.customerName && { customerName: input.customerName }),
          ...(input.customerPhone && { customerPhone: input.customerPhone }),
          // Ordering more re-opens a tab where the bill had been requested.
          status: "ACTIVE",
        },
      });
    }
    await tx.diningTable.update({
      where: { id: table.id },
      data: { activeSessionId: session.id, status: "OCCUPIED" },
    });

    const { orderSeq } = await tx.restaurant.update({
      where: { id: restaurant.id },
      data: { orderSeq: { increment: 1 } },
      select: { orderSeq: true },
    });
    const roundNumber = (await tx.order.count({ where: { sessionId: session.id } })) + 1;
    const lines = input.items.map((it) => {
      const dish = dishById.get(it.menuItemId)!;
      return {
        menuItemId: dish.id,
        name: dish.name,
        price: dish.price,
        quantity: it.quantity,
        spiceLevel: it.spiceLevel || "Regular",
        notes: it.notes || "",
      };
    });

    const order = await tx.order.create({
      data: {
        orderNumber: `ORD-${orderSeq}`,
        restaurantId: restaurant.id,
        sessionId: session.id,
        tableNumber: table.tableNumber,
        roundNumber,
        specialNote: input.specialNote || "",
        subtotal: lines.reduce((sum, l) => sum + l.price * l.quantity, 0),
        items: { create: lines },
      },
      include: orderInclude,
    });

    const updatedSession = await recalcSession(tx, session.id);
    return { session: updatedSession, order };
  });
}

export async function updateOrderStatus(restaurantId: string, orderId: string, status: OrderStatus) {
  return transaction(async (tx) => {
    const order = await tx.order.findFirst({ where: { id: orderId, restaurantId } });
    if (!order) throw new HttpError(404, "Order not found");
    const updated = await tx.order.update({
      where: { id: orderId },
      data: { status },
      include: orderInclude,
    });
    await recalcSession(tx, order.sessionId);
    return updated;
  });
}

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

interface PaymentInput {
  paymentMethod: PaymentMethodType;
  tipAmount?: number;
  splitCount?: number;
}

/**
 * Guest-initiated payment, authorised by the table QR token.
 *
 * - CASH does not close the tab: it flags the table so a waiter collects the cash
 *   and settles the tab from the dashboard.
 * - Online methods are still SIMULATED (no gateway verification yet). Real bKash /
 *   Nagad / SSLCommerz integration with server-side verification is the next step.
 */
export async function processGuestPayment(input: PaymentInput & { tableToken: string }) {
  return transaction(async (tx) => {
    const table = await findTableByToken(tx, input.tableToken);
    await lockTable(tx, table.id);

    const config = table.restaurant.paymentConfig as Partial<PaymentGatewayConfig>;
    if (config[PAYMENT_METHOD_FLAG[input.paymentMethod]] === false) {
      throw new HttpError(400, "This payment method is not accepted by the restaurant.");
    }

    const lockedTable = await tx.diningTable.findUniqueOrThrow({ where: { id: table.id } });
    const session = lockedTable.activeSessionId
      ? await tx.tableSession.findFirst({
          where: { id: lockedTable.activeSessionId, status: { in: OPEN_SESSION_STATUSES } },
        })
      : null;
    if (!session) throw new HttpError(409, "There is no open bill on this table.");

    await applyTipAndSplit(tx, session.id, session.subtotal, input);

    if (input.paymentMethod === "CASH") {
      const refreshed = await recalcSession(tx, session.id);
      await tx.tableSession.update({ where: { id: session.id }, data: { status: "BILL_REQUESTED" } });
      await tx.diningTable.update({ where: { id: table.id }, data: { status: "BILL_REQUESTED" } });
      const alreadyAsked = await tx.serviceRequest.findFirst({
        where: { sessionId: session.id, type: "BRING_BILL", status: { not: "RESOLVED" } },
      });
      if (!alreadyAsked) {
        await tx.serviceRequest.create({
          data: {
            restaurantId: table.restaurantId,
            tableNumber: table.tableNumber,
            sessionId: session.id,
            type: "BRING_BILL",
            message: `Table ${table.tableNumber} wants to pay ৳${refreshed.totalAmount.toLocaleString()} in cash.`,
          },
        });
      }
      const result = await tx.tableSession.findUniqueOrThrow({
        where: { id: session.id },
        include: sessionWithOrdersInclude,
      });
      return { session: result, awaitingCash: true };
    }

    const paid = await settleSession(tx, session.id, input.paymentMethod);
    return { session: paid, awaitingCash: false };
  });
}

/** Staff settle a tab from the dashboard (typically after collecting cash). */
export async function processStaffPayment(
  restaurantId: string,
  input: PaymentInput & { sessionId: string }
) {
  return transaction(async (tx) => {
    const session = await tx.tableSession.findFirst({
      where: { id: input.sessionId, restaurantId },
    });
    if (!session) throw new HttpError(404, "Table session not found");
    await lockTable(tx, session.tableId);
    if (!OPEN_SESSION_STATUSES.includes(session.status)) {
      throw new HttpError(409, "This tab has already been settled.");
    }
    if (input.tipAmount !== undefined || input.splitCount !== undefined) {
      await applyTipAndSplit(tx, session.id, session.subtotal, input);
    }
    return { session: await settleSession(tx, session.id, input.paymentMethod), awaitingCash: false };
  });
}

async function applyTipAndSplit(
  tx: Tx,
  sessionId: string,
  subtotal: number,
  input: { tipAmount?: number; splitCount?: number }
) {
  const tip = Math.round(input.tipAmount ?? 0);
  if (tip > Math.max(subtotal, 1000)) {
    throw new HttpError(400, "Tip amount looks too high. Please check it.");
  }
  await tx.tableSession.update({
    where: { id: sessionId },
    data: { tipAmount: tip, paymentSplitCount: input.splitCount ?? 1 },
  });
}

async function settleSession(tx: Tx, sessionId: string, method: PaymentMethodType) {
  const session = await recalcSession(tx, sessionId);
  if (session.totalAmount <= 0) throw new HttpError(409, "There is nothing to pay on this tab yet.");

  const now = new Date();
  const trxId = newTrxId(method);

  await tx.order.updateMany({
    where: { sessionId, status: { not: "CANCELLED" } },
    data: { status: "SERVED" },
  });
  await tx.diningTable.update({
    where: { id: session.tableId },
    data: { status: "AVAILABLE", activeSessionId: null },
  });
  await tx.serviceRequest.updateMany({
    where: {
      status: { not: "RESOLVED" },
      OR: [
        { sessionId },
        { restaurantId: session.restaurantId, tableNumber: session.tableNumber },
      ],
    },
    data: { status: "RESOLVED", resolvedAt: now },
  });

  return tx.tableSession.update({
    where: { id: sessionId },
    data: {
      status: "PAID",
      paymentMethod: method,
      paymentTrxId: trxId,
      paidAmount: session.totalAmount,
      paidAt: now,
    },
    include: sessionWithOrdersInclude,
  });
}

// ---------------------------------------------------------------------------
// Service requests ("Call Waiter")
// ---------------------------------------------------------------------------

const DEFAULT_REQUEST_MESSAGES: Record<string, string> = {
  CALL_WAITER: "is calling a waiter for assistance.",
  WATER: "requested drinking water.",
  CUTLERY_NAPKINS: "requested extra napkins, plates & spoons.",
  CLEAN_TABLE: "requested quick table cleaning.",
  BRING_BILL: "requested the bill.",
  CUSTOM: "needs assistance.",
};

export async function createServiceRequest(input: {
  tableToken: string;
  type: keyof typeof DEFAULT_REQUEST_MESSAGES;
  message?: string;
}) {
  return transaction(async (tx) => {
    const table = await findTableByToken(tx, input.tableToken);

    const recentDuplicate = await tx.serviceRequest.findFirst({
      where: {
        restaurantId: table.restaurantId,
        tableNumber: table.tableNumber,
        type: input.type,
        status: "PENDING",
        createdAt: { gte: new Date(Date.now() - 60_000) },
      },
    });
    if (recentDuplicate) return recentDuplicate;

    const sr = await tx.serviceRequest.create({
      data: {
        restaurantId: table.restaurantId,
        tableNumber: table.tableNumber,
        sessionId: table.activeSessionId,
        type: input.type,
        message: input.message || `Table ${table.tableNumber} ${DEFAULT_REQUEST_MESSAGES[input.type]}`,
      },
    });

    if (input.type === "BRING_BILL") {
      await tx.diningTable.update({ where: { id: table.id }, data: { status: "BILL_REQUESTED" } });
      if (table.activeSessionId) {
        await tx.tableSession.updateMany({
          where: { id: table.activeSessionId, status: "ACTIVE" },
          data: { status: "BILL_REQUESTED" },
        });
      }
    }
    return sr;
  });
}

export async function updateServiceRequestStatus(
  restaurantId: string,
  requestId: string,
  status: "PENDING" | "ACKNOWLEDGED" | "RESOLVED"
) {
  const sr = await prisma.serviceRequest.findFirst({ where: { id: requestId, restaurantId } });
  if (!sr) throw new HttpError(404, "Request not found");
  return prisma.serviceRequest.update({
    where: { id: requestId },
    data: { status, resolvedAt: status === "RESOLVED" ? new Date() : null },
  });
}

// ---------------------------------------------------------------------------
// Menu
// ---------------------------------------------------------------------------

async function assertCategoryOwned(restaurantId: string, categoryId: string) {
  const category = await prisma.category.findFirst({ where: { id: categoryId, restaurantId } });
  if (!category) throw new HttpError(400, "Category not found");
}

export async function addCategory(restaurantId: string, input: { name: string; icon?: string }) {
  const count = await prisma.category.count({ where: { restaurantId } });
  return prisma.category.create({
    data: { restaurantId, name: input.name, icon: input.icon || "utensils", sortOrder: count + 1 },
  });
}

export async function addMenuItem(restaurantId: string, input: z.infer<typeof menuItemCreateSchema>) {
  await assertCategoryOwned(restaurantId, input.categoryId);
  return prisma.menuItem.create({
    data: {
      restaurantId,
      categoryId: input.categoryId,
      name: input.name,
      description: input.description || "",
      price: input.price,
      imageUrl: input.imageUrl || DEFAULT_DISH_IMAGE,
      isAvailable: input.isAvailable ?? true,
      isPopular: input.isPopular ?? false,
      isSpicy: input.isSpicy ?? false,
      prepTimeMinutes: input.prepTimeMinutes ?? 15,
      dietaryTags: input.dietaryTags ?? [],
    },
  });
}

export async function updateMenuItem(
  restaurantId: string,
  id: string,
  updates: z.infer<typeof menuItemUpdateSchema>["updates"]
) {
  const item = await prisma.menuItem.findFirst({ where: { id, restaurantId } });
  if (!item) throw new HttpError(404, "Menu item not found");
  if (updates.categoryId) await assertCategoryOwned(restaurantId, updates.categoryId);
  return prisma.menuItem.update({
    where: { id },
    data: { ...updates, ...(updates.imageUrl === "" && { imageUrl: DEFAULT_DISH_IMAGE }) },
  });
}

export async function deleteMenuItem(restaurantId: string, id: string) {
  const { count } = await prisma.menuItem.deleteMany({ where: { id, restaurantId } });
  if (count === 0) throw new HttpError(404, "Menu item not found");
}

// ---------------------------------------------------------------------------
// Tables
// ---------------------------------------------------------------------------

export async function addDiningTable(restaurantId: string, input: z.infer<typeof tableCreateSchema>) {
  try {
    return await prisma.diningTable.create({
      data: {
        restaurantId,
        tableNumber: input.tableNumber,
        displayName: input.displayName || `Table ${input.tableNumber}`,
        capacity: input.capacity ?? 4,
        zone: input.zone || "Main Hall",
      },
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new HttpError(409, `Table ${input.tableNumber} already exists`);
    throw err;
  }
}

export async function deleteDiningTable(restaurantId: string, tableId: string) {
  const table = await prisma.diningTable.findFirst({ where: { id: tableId, restaurantId } });
  if (!table) throw new HttpError(404, "Table not found");
  if (table.activeSessionId) {
    throw new HttpError(409, `Table ${table.tableNumber} has an open tab. Settle it before deleting.`);
  }
  await prisma.diningTable.delete({ where: { id: tableId } });
}

// ---------------------------------------------------------------------------
// Online ordering: pickup & delivery for guests outside the restaurant
// ---------------------------------------------------------------------------

/** Each customer may have at most this many unfinished orders at one restaurant. */
const MAX_OPEN_ORDERS_PER_PHONE = 3;

/** Allowed status moves. Anything not listed (e.g. COMPLETED -> PENDING) is refused. */
const ONLINE_TRANSITIONS: Record<OnlineOrderStatus, OnlineOrderStatus[]> = {
  PENDING: ["PREPARING", "REJECTED", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED"],
  OUT_FOR_DELIVERY: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  REJECTED: [],
  CANCELLED: [],
};

const onlineOrderCustomerOmit = { trackingToken: true } satisfies Prisma.OnlineOrderOmit;

/** Stores phone numbers in one shape, so "017-1234 5678" and "01712345678" count as the same customer. */
function normalizePhone(value: string): string {
  return value.replace(/[\s-]/g, "");
}

function onlineOrderingOpen(r: {
  onlineOrdersPaused: boolean;
  pickupEnabled: boolean;
  deliveryEnabled: boolean;
}) {
  return !r.onlineOrdersPaused && (r.pickupEnabled || r.deliveryEnabled);
}

/** Public menu and ordering rules for the pickup/delivery page. */
export async function getStorefront(slug: string) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { slug },
    select: storefrontRestaurantSelect,
  });
  if (!restaurant) throw new HttpError(404, "Restaurant not found");

  const [categories, menuItems] = await Promise.all([
    prisma.category.findMany({ where: { restaurantId: restaurant.id }, orderBy: { sortOrder: "asc" } }),
    prisma.menuItem.findMany({ where: { restaurantId: restaurant.id }, orderBy: { createdAt: "asc" } }),
  ]);

  return { restaurant, categories, menuItems, acceptingOrders: onlineOrderingOpen(restaurant) };
}

export async function placeOnlineOrder(input: z.infer<typeof onlineOrderSchema>) {
  const customerPhone = normalizePhone(input.customerPhone);

  return transaction(async (tx) => {
    const restaurant = await tx.restaurant.findUnique({ where: { slug: input.slug } });
    if (!restaurant) throw new HttpError(404, "Restaurant not found");

    if (restaurant.onlineOrdersPaused) {
      throw new HttpError(409, `${restaurant.name} is not taking online orders right now. Please try again later.`);
    }
    const isDelivery = input.fulfillmentType === "DELIVERY";
    if (isDelivery && !restaurant.deliveryEnabled) {
      throw new HttpError(400, `${restaurant.name} does not offer delivery. Please choose pickup.`);
    }
    if (!isDelivery && !restaurant.pickupEnabled) {
      throw new HttpError(400, `${restaurant.name} does not offer pickup orders.`);
    }

    const config = restaurant.paymentConfig as Partial<PaymentGatewayConfig>;
    if (config[PAYMENT_METHOD_FLAG[input.paymentMethod]] === false) {
      throw new HttpError(400, "This payment method is not accepted by the restaurant.");
    }

    // Stops one number from flooding the kitchen with orders.
    const openForPhone = await tx.onlineOrder.count({
      where: { restaurantId: restaurant.id, customerPhone, status: { in: OPEN_ONLINE_STATUSES } },
    });
    if (openForPhone >= MAX_OPEN_ORDERS_PER_PHONE) {
      throw new HttpError(
        429,
        "You already have several orders in progress here. Please wait for them to finish or call the restaurant."
      );
    }

    // Prices and names always come from the database, never from the client.
    const ids = [...new Set(input.items.map((i) => i.menuItemId))];
    const dishes = await tx.menuItem.findMany({
      where: { id: { in: ids }, restaurantId: restaurant.id },
    });
    const dishById = new Map(dishes.map((d) => [d.id, d]));
    for (const id of ids) {
      const dish = dishById.get(id);
      if (!dish) throw new HttpError(400, "One of the dishes in your cart is no longer on the menu.");
      if (!dish.isAvailable) throw new HttpError(409, `${dish.name} has just sold out. Please remove it.`);
    }

    const lines = input.items.map((it) => {
      const dish = dishById.get(it.menuItemId)!;
      return {
        menuItemId: dish.id,
        name: dish.name,
        price: dish.price,
        quantity: it.quantity,
        spiceLevel: it.spiceLevel || "Regular",
        notes: it.notes || "",
      };
    });
    const subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);

    if (isDelivery && subtotal < restaurant.deliveryMinOrder) {
      throw new HttpError(
        400,
        `The minimum order for delivery is ৳${restaurant.deliveryMinOrder.toLocaleString()}. Please add a little more.`
      );
    }

    // Takeaway pays VAT but no dine-in service charge.
    const vatAmount = Math.round((subtotal * restaurant.vatPercentage) / 100);
    const freeDelivery = restaurant.freeDeliveryAbove > 0 && subtotal >= restaurant.freeDeliveryAbove;
    const deliveryFee = isDelivery && !freeDelivery ? Math.round(restaurant.deliveryFee) : 0;
    const totalAmount = subtotal + vatAmount + deliveryFee;

    // Online methods are SIMULATED, like table payments, until real gateway
    // verification (roadmap step 2) replaces this with an IPN callback.
    const paidNow = input.paymentMethod !== "CASH";
    const now = new Date();

    const { orderSeq } = await tx.restaurant.update({
      where: { id: restaurant.id },
      data: { orderSeq: { increment: 1 } },
      select: { orderSeq: true },
    });

    return tx.onlineOrder.create({
      data: {
        orderNumber: `${isDelivery ? "DL" : "PU"}-${orderSeq}`,
        restaurantId: restaurant.id,
        fulfillmentType: input.fulfillmentType,
        customerName: input.customerName,
        customerPhone,
        deliveryAddress: isDelivery ? input.deliveryAddress : null,
        deliveryNote: isDelivery ? input.deliveryNote || null : null,
        specialNote: input.specialNote || null,
        subtotal,
        vatAmount,
        deliveryFee,
        totalAmount,
        paymentMethod: input.paymentMethod,
        paymentStatus: paidNow ? "PAID" : "UNPAID",
        paymentTrxId: paidNow ? newTrxId(input.paymentMethod) : null,
        paidAt: paidNow ? now : null,
        items: { create: lines },
      },
      include: { items: true },
    });
  });
}

/** Customer tracking view. The tracking token is the customer's proof that the order is theirs. */
export async function getOnlineOrderForCustomer(orderId: string, token: string) {
  const order = await prisma.onlineOrder.findUnique({
    where: { id: orderId },
    include: {
      items: true,
      restaurant: { select: { name: true, slug: true, phone: true, address: true, vatPercentage: true } },
    },
  });
  if (!order || !tokensMatch(token, order.trackingToken)) {
    throw new HttpError(404, "We couldn't find that order. Please use the link you got after ordering.");
  }
  const { trackingToken: _t, restaurant, ...rest } = order;
  return { order: rest, restaurant };
}

/** Customers may cancel only while the restaurant has not accepted the order yet. */
export async function cancelOnlineOrderByCustomer(orderId: string, token: string) {
  return transaction(async (tx) => {
    const order = await tx.onlineOrder.findUnique({ where: { id: orderId } });
    if (!order || !tokensMatch(token, order.trackingToken)) {
      throw new HttpError(404, "We couldn't find that order.");
    }
    // Conditional update, so a cancel cannot race the restaurant accepting it.
    const { count } = await tx.onlineOrder.updateMany({
      where: { id: orderId, status: "PENDING" },
      data: { status: "CANCELLED", rejectionReason: "Cancelled by customer" },
    });
    if (count === 0) {
      throw new HttpError(
        409,
        "The restaurant has already started on this order, so it can't be cancelled online. Please call them."
      );
    }
    return tx.onlineOrder.findUniqueOrThrow({
      where: { id: orderId },
      include: { items: true },
      omit: onlineOrderCustomerOmit,
    });
  });
}

/** Restaurant staff move an online order through its stages. */
export async function updateOnlineOrderStatus(
  restaurantId: string,
  input: {
    orderId: string;
    status: OnlineOrderStatus;
    rejectionReason?: string;
    etaMinutes?: number;
  }
) {
  return transaction(async (tx) => {
    const order = await tx.onlineOrder.findFirst({
      where: { id: input.orderId, restaurantId },
      include: { restaurant: { select: { pickupEtaMinutes: true, deliveryEtaMinutes: true } } },
    });
    if (!order) throw new HttpError(404, "Order not found");

    const from = order.status as OnlineOrderStatus;
    const to = input.status;
    const isDelivery = order.fulfillmentType === "DELIVERY";
    if (!ONLINE_TRANSITIONS[from].includes(to)) {
      throw new HttpError(409, `Order ${order.orderNumber} can't move from ${from} to ${to}.`);
    }
    if (to === "OUT_FOR_DELIVERY" && !isDelivery) {
      throw new HttpError(400, "Pickup orders are not sent out for delivery.");
    }
    if (to === "COMPLETED" && from === "READY" && isDelivery) {
      throw new HttpError(409, "Mark the order as out for delivery first.");
    }

    const now = new Date();
    const data: Prisma.OnlineOrderUpdateManyMutationInput = { status: to };

    if (to === "PREPARING") {
      const eta =
        input.etaMinutes ??
        (isDelivery ? order.restaurant.deliveryEtaMinutes : order.restaurant.pickupEtaMinutes);
      data.acceptedAt = now;
      data.estimatedReadyAt = new Date(now.getTime() + eta * 60_000);
    }
    if (to === "REJECTED" || to === "CANCELLED") {
      data.rejectionReason = input.rejectionReason || null;
    }
    if (to === "COMPLETED") {
      data.completedAt = now;
      // Handing over the food means the cash was collected at the counter or door.
      if (order.paymentStatus !== "PAID") {
        data.paymentStatus = "PAID";
        data.paidAt = now;
        data.paymentTrxId = newTrxId(order.paymentMethod as PaymentMethodType);
      }
    }

    // Conditional on the status we validated against, so two staff tapping at once can't skip a step.
    const { count } = await tx.onlineOrder.updateMany({
      where: { id: order.id, status: from },
      data,
    });
    if (count === 0) throw new HttpError(409, "This order was just updated by someone else. Please refresh.");

    return tx.onlineOrder.findUniqueOrThrow({
      where: { id: order.id },
      include: { items: true },
      omit: onlineOrderCustomerOmit,
    });
  });
}
