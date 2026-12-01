// Seeds the demo restaurant "Sultan's Kacchi & Grill Lounge".
// Re-running it resets ONLY the demo restaurant (matched by slug); other restaurants are untouched.
//
// Demo login: admin@sultanslounge.bd / demo1234
// Demo table tokens are fixed (sultans-demo-<table>) so the home page can link to them.
// Real restaurants get random, unguessable tokens.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

// The demo account has a publicly known password and guessable table tokens.
// Refuse to create it on a non-local database unless explicitly allowed.
const dbHost = (() => {
  try {
    return new URL(process.env.DATABASE_URL ?? "").hostname;
  } catch {
    return "";
  }
})();
const isLocalDb = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(dbHost);
if (!isLocalDb && process.env.ALLOW_DEMO_SEED !== "true") {
  console.error(
    `Refusing to seed the demo restaurant into "${dbHost || "unknown host"}".\n` +
      "The demo login (demo1234) and table tokens are public. If you really want a public demo\n" +
      "on this database, re-run with ALLOW_DEMO_SEED=true."
  );
  process.exit(1);
}

const prisma = new PrismaClient();

const DEMO_SLUG = "sultans-lounge";
const minutesAgo = (m) => new Date(Date.now() - m * 60_000);
const img = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=800&q=80`;

async function main() {
  console.log("Seeding demo restaurant...");

  await prisma.restaurant.deleteMany({ where: { slug: DEMO_SLUG } });

  const restaurant = await prisma.restaurant.create({
    data: {
      id: "rest-sultans-01",
      name: "Sultan's Kacchi & Grill Lounge",
      slug: DEMO_SLUG,
      description:
        "Authentic Old Dhaka Shahi Kacchi, Mezbani Beef, Charcoal Kebabs & Artisan Desserts. Scan your table QR code to order directly to our kitchen and pay seamlessly.",
      address: "House 42, Road 11, Banani, Dhaka-1213, Bangladesh",
      phone: "+880 1711-987654",
      email: "admin@sultanslounge.bd",
      passwordHash: await bcrypt.hash("demo1234", 12),
      currency: "BDT",
      vatPercentage: 5.0,
      serviceChargePercentage: 5.0,
      wifiName: "Sultans_Guest_5G",
      wifiPassword: "kacchi2026",
      orderSeq: 1045,
      pickupEnabled: true,
      deliveryEnabled: true,
      deliveryFee: 60,
      deliveryMinOrder: 300,
      freeDeliveryAbove: 1500,
      deliveryAreaNote: "We deliver within Banani, Gulshan, Mohakhali & Niketan.",
      pickupEtaMinutes: 20,
      deliveryEtaMinutes: 45,
      paymentConfig: {
        bkashEnabled: true,
        bkashMerchantNumber: "01711-987654",
        nagadEnabled: true,
        nagadMerchantNumber: "01819-223344",
        rocketEnabled: true,
        rocketMerchantNumber: "01911-445566-8",
        upayEnabled: true,
        upayMerchantNumber: "01611-778899",
        banglaQrEnabled: true,
        banglaQrMerchantId: "BD-NPSB-994021",
        banglaQrBankName: "City Bank PLC (Bangla QR)",
        sslcommerzEnabled: true,
        sslcommerzStoreId: "sultanslounge001live",
        digitalWalletEnabled: true,
        cashEnabled: true,
      },
      createdAt: new Date(Date.now() - 86400000 * 30),
    },
  });
  const restaurantId = restaurant.id;

  await prisma.category.createMany({
    data: [
      { id: "cat-1", name: "Shahi Biriyani & Platter", icon: "crown", sortOrder: 1 },
      { id: "cat-2", name: "Charcoal Kebabs & Tandoor", icon: "flame", sortOrder: 2 },
      { id: "cat-3", name: "Curries & Mezbani", icon: "soup", sortOrder: 3 },
      { id: "cat-4", name: "Artisan Naan & Parathas", icon: "wheat", sortOrder: 4 },
      { id: "cat-5", name: "Shahi Desserts & Drinks", icon: "cup-soda", sortOrder: 5 },
    ].map((c) => ({ ...c, restaurantId })),
  });

  await prisma.menuItem.createMany({
    data: [
      {
        id: "item-1",
        categoryId: "cat-1",
        name: "Basmati Shahi Mutton Kacchi (Single)",
        description:
          "Slow-cooked premium chinigura/basmati rice layered with tender marinated mutton, saffron, potato, and secret Old Dhaka spices.",
        price: 480,
        imageUrl: img("photo-1563379091339-03b21ab4a4f8"),
        isPopular: true,
        prepTimeMinutes: 12,
        dietaryTags: ["Halal", "Chef's Signature", "Bestseller"],
      },
      {
        id: "item-2",
        categoryId: "cat-1",
        name: "Royal Kacchi Khadim Platter (For 2)",
        description:
          "2 portions of Basmati Mutton Kacchi, 2 Chicken Roast, 2 Beef Jali Kebab, 2 Borhani, and 2 Zafrani Firni.",
        price: 1350,
        imageUrl: img("photo-1633945274405-b6c8069047b0"),
        isPopular: true,
        prepTimeMinutes: 15,
        dietaryTags: ["Halal", "Combo Platter", "Shareable"],
      },
      {
        id: "item-3",
        categoryId: "cat-1",
        name: "Old Dhaka Morog Polao",
        description:
          "Aromatic chinigura polao cooked in rich almond & yogurt gravy with quarter deshi chicken roast and boiled egg.",
        price: 360,
        imageUrl: img("photo-1589302168068-964664d93dc0"),
        prepTimeMinutes: 12,
        dietaryTags: ["Halal", "Classic"],
      },
      {
        id: "item-4",
        categoryId: "cat-2",
        name: "Peshawari Beef Seekh Kebab",
        description:
          "Charcoal-grilled minced beef skewered with crushed coriander, green chili, ginger, and smoky ghee glaze.",
        price: 390,
        imageUrl: img("photo-1555939594-58d7cb561ad1"),
        isPopular: true,
        isSpicy: true,
        prepTimeMinutes: 18,
        dietaryTags: ["Halal", "Spicy", "Charcoal Grill"],
      },
      {
        id: "item-5",
        categoryId: "cat-2",
        name: "Creamy Chicken Malai Tikka (6 pcs)",
        description:
          "Boneless chicken cubes marinated overnight in cashew paste, heavy cream, white pepper, and cardamom, roasted in clay tandoor.",
        price: 420,
        imageUrl: img("photo-1599487488170-d11ec9c172f0"),
        isPopular: true,
        prepTimeMinutes: 16,
        dietaryTags: ["Halal", "High Protein"],
      },
      {
        id: "item-6",
        categoryId: "cat-3",
        name: "Chattogram Traditional Mezbani Beef",
        description:
          "Rich, fiery dark beef curry slow-cooked with radhuni, roasted mustard, black pepper, and aromatic spices.",
        price: 460,
        imageUrl: img("photo-1545247181-516773cae754"),
        isPopular: true,
        isSpicy: true,
        prepTimeMinutes: 14,
        dietaryTags: ["Halal", "Spicy", "Regional Special"],
      },
      {
        id: "item-7",
        categoryId: "cat-4",
        name: "Butter Garlic Tandoori Naan",
        description:
          "Fluffy leavened clay-oven bread brushed generously with roasted garlic butter and fresh cilantro.",
        price: 95,
        imageUrl: img("photo-1601050690597-df0568f70950"),
        prepTimeMinutes: 8,
        dietaryTags: ["Vegetarian", "Fresh Baked"],
      },
      {
        id: "item-8",
        categoryId: "cat-5",
        name: "Signature Mint Spiced Borhani",
        description:
          "Chilled traditional spiced yogurt drink blended with fresh mint, green chili, black salt, and roasted cumin.",
        price: 110,
        imageUrl: img("photo-1513558161293-cdaf765ed2fd"),
        isPopular: true,
        prepTimeMinutes: 5,
        dietaryTags: ["Must Try", "Digestive"],
      },
      {
        id: "item-9",
        categoryId: "cat-5",
        name: "Clay Pot Shahi Zafrani Firni",
        description:
          "Silky ground rice pudding infused with Kashmiri saffron, pistachios, almonds, and edible silver leaf.",
        price: 140,
        imageUrl: img("photo-1551024709-8f23befc6f87"),
        isPopular: true,
        prepTimeMinutes: 5,
        dietaryTags: ["Sweet", "Vegetarian"],
      },
    ].map((m) => ({ ...m, restaurantId })),
  });

  const tables = [
    { id: "tbl-1", tableNumber: "T1", displayName: "Table 01 - Window View", capacity: 4, zone: "Main Hall" },
    { id: "tbl-2", tableNumber: "T2", displayName: "Table 02 - Center Booth", capacity: 4, zone: "Main Hall" },
    { id: "tbl-3", tableNumber: "T3", displayName: "Table 03 - Family Corner", capacity: 6, zone: "Main Hall" },
    { id: "tbl-4", tableNumber: "T4", displayName: "Table 04 - Couple Table", capacity: 2, zone: "Main Hall" },
    { id: "tbl-5", tableNumber: "VIP-1", displayName: "VIP Lounge 01 (Private)", capacity: 8, zone: "VIP Lounge" },
    { id: "tbl-6", tableNumber: "RT-1", displayName: "Rooftop Breeze 01", capacity: 4, zone: "Rooftop" },
  ];
  await prisma.diningTable.createMany({
    data: tables.map((t) => ({
      ...t,
      restaurantId,
      qrToken: `sultans-demo-${t.tableNumber.toLowerCase()}`,
    })),
  });

  // Two running tabs so the dashboard has something to show.
  await prisma.tableSession.create({
    data: {
      id: "sess-demo-t1",
      restaurantId,
      tableId: "tbl-1",
      tableNumber: "T1",
      customerName: "Tanvir Ahmed",
      customerPhone: "01712345678",
      guestCount: 3,
      status: "ACTIVE",
      subtotal: 1180,
      vatAmount: 59,
      serviceChargeAmount: 59,
      totalAmount: 1298,
      startedAt: minutesAgo(28),
      orders: {
        create: [
          {
            id: "ord-demo-101",
            orderNumber: "ORD-1041",
            restaurantId,
            tableNumber: "T1",
            roundNumber: 1,
            status: "SERVED",
            specialNote: "Extra alu in kacchi please",
            subtotal: 960,
            createdAt: minutesAgo(26),
            items: {
              create: [
                {
                  menuItemId: "item-1",
                  name: "Basmati Shahi Mutton Kacchi (Single)",
                  price: 480,
                  quantity: 2,
                  spiceLevel: "Medium",
                  notes: "Hot & fresh",
                },
              ],
            },
          },
          {
            id: "ord-demo-102",
            orderNumber: "ORD-1042",
            restaurantId,
            tableNumber: "T1",
            roundNumber: 2,
            status: "PREPARING",
            specialNote: "Less ice in borhani",
            subtotal: 220,
            createdAt: minutesAgo(6),
            items: {
              create: [
                {
                  menuItemId: "item-8",
                  name: "Signature Mint Spiced Borhani",
                  price: 110,
                  quantity: 2,
                  spiceLevel: "Regular",
                },
              ],
            },
          },
        ],
      },
    },
  });

  await prisma.tableSession.create({
    data: {
      id: "sess-demo-t3",
      restaurantId,
      tableId: "tbl-3",
      tableNumber: "T3",
      customerName: "Nusrat Jahan",
      customerPhone: "01819876543",
      guestCount: 4,
      status: "BILL_REQUESTED",
      subtotal: 1770,
      vatAmount: 89,
      serviceChargeAmount: 89,
      totalAmount: 1948,
      paymentSplitCount: 2,
      startedAt: minutesAgo(45),
      orders: {
        create: [
          {
            id: "ord-demo-103",
            orderNumber: "ORD-1043",
            restaurantId,
            tableNumber: "T3",
            roundNumber: 1,
            status: "READY",
            specialNote: "Serve malai tikka with mint chutney",
            subtotal: 1770,
            createdAt: minutesAgo(40),
            items: {
              create: [
                {
                  menuItemId: "item-2",
                  name: "Royal Kacchi Khadim Platter (For 2)",
                  price: 1350,
                  quantity: 1,
                  spiceLevel: "Medium",
                },
                {
                  menuItemId: "item-5",
                  name: "Creamy Chicken Malai Tikka (6 pcs)",
                  price: 420,
                  quantity: 1,
                  spiceLevel: "Mild",
                },
              ],
            },
          },
        ],
      },
    },
  });

  await prisma.diningTable.update({
    where: { id: "tbl-1" },
    data: { status: "OCCUPIED", activeSessionId: "sess-demo-t1" },
  });
  await prisma.diningTable.update({
    where: { id: "tbl-3" },
    data: { status: "BILL_REQUESTED", activeSessionId: "sess-demo-t3" },
  });

  await prisma.serviceRequest.create({
    data: {
      restaurantId,
      tableNumber: "T1",
      sessionId: "sess-demo-t1",
      type: "WATER",
      message: "Table T1 requested 3 glasses of normal water & extra tissues.",
      createdAt: minutesAgo(3),
    },
  });

  // Online pickup & delivery orders: one new (waiting to be accepted), one cooking.
  await prisma.onlineOrder.create({
    data: {
      id: "online-demo-1",
      orderNumber: "DL-1044",
      restaurantId,
      fulfillmentType: "DELIVERY",
      status: "PENDING",
      customerName: "Farhana Rahman",
      customerPhone: "01911223344",
      deliveryAddress: "House 7, Road 2, Block F, Banani, Dhaka",
      deliveryNote: "4th floor, please call on arrival",
      subtotal: 870,
      vatAmount: 44,
      deliveryFee: 60,
      totalAmount: 974,
      paymentMethod: "CASH",
      createdAt: minutesAgo(2),
      items: {
        create: [
          { menuItemId: "item-1", name: "Basmati Shahi Mutton Kacchi (Single)", price: 480, quantity: 1, spiceLevel: "Medium" },
          { menuItemId: "item-4", name: "Peshawari Beef Seekh Kebab", price: 390, quantity: 1, spiceLevel: "Naga Spicy" },
        ],
      },
    },
  });

  await prisma.onlineOrder.create({
    data: {
      id: "online-demo-2",
      orderNumber: "PU-1045",
      restaurantId,
      fulfillmentType: "PICKUP",
      status: "PREPARING",
      customerName: "Arif Hossain",
      customerPhone: "01556677889",
      specialNote: "Pack the borhani separately",
      subtotal: 735,
      vatAmount: 37,
      totalAmount: 772,
      paymentMethod: "BKASH",
      paymentStatus: "PAID",
      paymentTrxId: "BKSDEMO12345",
      paidAt: minutesAgo(12),
      acceptedAt: minutesAgo(10),
      estimatedReadyAt: minutesAgo(-10),
      createdAt: minutesAgo(12),
      items: {
        create: [
          { menuItemId: "item-5", name: "Creamy Chicken Malai Tikka (6 pcs)", price: 420, quantity: 1, spiceLevel: "Mild" },
          { menuItemId: "item-8", name: "Signature Mint Spiced Borhani", price: 110, quantity: 2, spiceLevel: "Regular" },
          { menuItemId: "item-7", name: "Butter Garlic Tandoori Naan", price: 95, quantity: 1, spiceLevel: "Regular" },
        ],
      },
    },
  });

  console.log(`Seeded ${restaurant.name}`);
  console.log("  Dashboard login: admin@sultanslounge.bd / demo1234");
  console.log("  Demo table URL:  /r/sultans-lounge/table/T1?k=sultans-demo-t1");
  console.log("  Online orders:   /r/sultans-lounge/order");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
