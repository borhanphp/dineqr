export type PaymentMethodType =
  | "BKASH"
  | "NAGAD"
  | "ROCKET"
  | "UPAY"
  | "BANGLA_QR"
  | "SSLCOMMERZ_CARD"
  | "DIGITAL_WALLET"
  | "CASH";

export type OrderStatus = "PENDING" | "PREPARING" | "READY" | "SERVED" | "CANCELLED";

export type TableStatus = "AVAILABLE" | "OCCUPIED" | "BILL_REQUESTED";

export type SessionStatus = "ACTIVE" | "BILL_REQUESTED" | "PAID" | "CLOSED";

export type ServiceRequestType =
  | "CALL_WAITER"
  | "WATER"
  | "CUTLERY_NAPKINS"
  | "CLEAN_TABLE"
  | "BRING_BILL"
  | "CUSTOM";

export interface PaymentGatewayConfig {
  bkashEnabled: boolean;
  bkashMerchantNumber: string;
  nagadEnabled: boolean;
  nagadMerchantNumber: string;
  rocketEnabled: boolean;
  rocketMerchantNumber: string;
  upayEnabled: boolean;
  upayMerchantNumber: string;
  banglaQrEnabled: boolean;
  banglaQrMerchantId: string;
  banglaQrBankName: string;
  sslcommerzEnabled: boolean;
  sslcommerzStoreId: string;
  digitalWalletEnabled: boolean;
  cashEnabled: boolean;
}

export interface Restaurant {
  id: string;
  name: string;
  slug: string;
  description: string;
  address: string;
  phone: string;
  /** Only present in the authenticated dashboard payload. */
  email?: string;
  currency: string;
  vatPercentage: number;
  serviceChargePercentage: number;
  wifiName?: string;
  wifiPassword?: string;
  paymentConfig: PaymentGatewayConfig;
  createdAt: string;
}

export interface Category {
  id: string;
  restaurantId: string;
  name: string;
  icon: string;
  sortOrder: number;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  isAvailable: boolean;
  isPopular: boolean;
  isSpicy: boolean;
  prepTimeMinutes: number;
  dietaryTags: string[];
}

export interface DiningTable {
  id: string;
  restaurantId: string;
  tableNumber: string;
  displayName: string;
  capacity: number;
  zone: string;
  status: TableStatus;
  activeSessionId?: string | null;
  /** Secret QR token. Only present in the authenticated dashboard payload. */
  qrToken?: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  spiceLevel?: string;
  notes?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  restaurantId: string;
  sessionId: string;
  tableNumber: string;
  roundNumber: number;
  status: OrderStatus;
  specialNote?: string;
  subtotal: number;
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface TableSession {
  id: string;
  restaurantId: string;
  tableId: string;
  tableNumber: string;
  customerName?: string;
  customerPhone?: string;
  guestCount: number;
  status: SessionStatus;
  subtotal: number;
  vatAmount: number;
  serviceChargeAmount: number;
  tipAmount: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  paymentMethod?: PaymentMethodType;
  paymentTrxId?: string;
  paymentSplitCount: number;
  startedAt: string;
  paidAt?: string;
  orders: Order[];
}

export interface ServiceRequest {
  id: string;
  restaurantId: string;
  tableNumber: string;
  sessionId?: string;
  type: ServiceRequestType;
  message: string;
  status: "PENDING" | "ACKNOWLEDGED" | "RESOLVED";
  createdAt: string;
  resolvedAt?: string;
}


