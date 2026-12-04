import type { OrderStatus } from '../../types/store';

export function OrderStatusBadge({ status }: { status: OrderStatus | string }) {
  const styles: Record<string, string> = {
    New: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    Confirmed: 'bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]',
    Dispatched: 'bg-[#F5F3FF] text-[#6D28D9] border-[#DDD6FE]',
    Delivered: 'bg-[#ECFDF5] text-[#15803D] border-[#BBF7D0]',
    Returned: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
    Cancelled: 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0]',
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border whitespace-nowrap ${
        styles[status] || 'bg-[#F8FAFC] text-[#475569] border-[#E5E7EB]'
      }`}
    >
      {status}
    </span>
  );
}
