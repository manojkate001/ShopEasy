import { OrderStatus } from '../models/models';

export function statusClass(s: OrderStatus): string {
  switch (s) {
    case 'PENDING': return 'text-bg-warning';
    case 'PAID': return 'text-bg-success';
    case 'SHIPPED': return 'text-bg-info';
    case 'DELIVERED': return 'text-bg-primary';
    case 'CANCELLED': return 'text-bg-danger';
  }
}