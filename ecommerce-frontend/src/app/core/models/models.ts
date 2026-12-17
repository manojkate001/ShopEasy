export type Role = 'CUSTOMER' | 'ADMIN';
export type OrderStatus = 'PENDING' | 'PAID' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface Category { id: number; name: string; description?: string; }

export interface Product {
  id: number;
  name: string;
  description?: string;
  price: number;
  stock: number;
  imageUrl?: string;
  categoryId: number;
  categoryName: string;
}

export interface AuthResponse {
  token: string;
  tokenType: string;
  expiresInMs: number;
  userId: number;
  name: string;
  email: string;
  role: Role;
}

export interface CartItem {
  itemId: number; productId: number; productName: string; imageUrl?: string;
  price: number; quantity: number; subtotal: number;
}
export interface Cart { cartId: number; items: CartItem[]; totalItems: number; totalAmount: number; }

export interface OrderItem {
  productId: number; productName: string; quantity: number;
  priceAtPurchase: number; subtotal: number;
}
export interface Order {
  id: number; status: OrderStatus; totalAmount: number; shippingAddress: string;
  createdAt: string; items: OrderItem[];
}

export interface ApiError {
  status: number; error: string; message: string; fieldErrors?: Record<string, string>;
}

export interface PaymentInit {
  orderId: number;
  razorpayOrderId: string;
  amount: number;      // paise
  currency: string;
  keyId: string;
}

export interface PaymentResult {
  orderId: number;
  orderStatus: OrderStatus;
  paymentStatus: 'CREATED' | 'SUCCESS' | 'FAILED';
  razorpayPaymentId: string | null;
}

export interface ProductRequest {
  name: string;
  description: string | null;
  price: number;
  stock: number;
  imageUrl: string | null;
  categoryId: number;
}

export interface CategoryRequest {
  name: string;
  description: string | null;
}