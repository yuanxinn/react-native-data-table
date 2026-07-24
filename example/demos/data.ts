export interface Order {
  id: string;
  name: string;
  category: string;
  amount: number;
  status: '已完成' | '进行中' | '已取消';
}

export interface OrderItem {
  sku: string;
  title: string;
  qty: number;
  price: number;
}

const CATEGORIES = ['数码', '家居', '服饰', '食品'];
const STATUSES: Order['status'][] = ['已完成', '进行中', '已取消'];

export const ORDERS: Order[] = Array.from({ length: 60 }, (_, i) => ({
  id: `order-${i + 1}`,
  name: `订单 ${i + 1} 号商品`,
  category: CATEGORIES[i % CATEGORIES.length],
  amount: Math.round(((i * 37) % 500) * 100) / 100 + 10,
  status: STATUSES[i % STATUSES.length],
}));

export const STATUS_COLOR: Record<Order['status'], string> = {
  已完成: '#16a34a',
  进行中: '#2563eb',
  已取消: '#9ca3af',
};

/** 模拟接口：按订单号延迟返回明细行 */
export function fetchOrderItems(order: Order): Promise<OrderItem[]> {
  const seq = Number(order.id.replace('order-', ''));
  const items: OrderItem[] = Array.from({ length: (seq % 3) + 1 }, (_, i) => ({
    sku: `SKU-${seq}-${i + 1}`,
    title: `${order.name} 明细 ${i + 1}`,
    qty: (i + seq) % 5 || 1,
    price: Math.round((order.amount / ((i + seq) % 5 || 1)) * 100) / 100,
  }));
  return new Promise((resolve) => setTimeout(() => resolve(items), 600));
}
