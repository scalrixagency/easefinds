import { AlertCircle, CheckCircle2, RefreshCw, Search, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { formatPkr } from '../../data/product';
import { supabaseClient } from '../../lib/supabaseClient';
import type { OrderRecord, OrderStatus } from '../../types/store';
import { AdminApiError, adminFetch } from '../api';
import { OrderStatusBadge } from '../components/StatusBadge';

function shouldFallbackToDirectSupabase(apiErr: unknown): boolean {
  const msg = apiErr instanceof Error ? apiErr.message : '';
  return (
    msg.startsWith('Unexpected server response') ||
    msg.includes('Failed to fetch') ||
    (apiErr instanceof AdminApiError && apiErr.status >= 500)
  );
}

const ALL_STATUSES: OrderStatus[] = [
  'New',
  'Confirmed',
  'Dispatched',
  'Delivered',
  'Returned',
  'Cancelled',
];

const ORDER_EXTENDED_COLUMNS =
  'id, order_number, product_id, product_slug, product_title, offer_id, offer_label, pieces_per_offer, quantity, total_pieces, unit_price_pkr, subtotal_pkr, delivery_fee_pkr, total_pkr, line_items, customer_name, customer_phone, city, delivery_address, payment_method, status, created_at, updated_at';

const ORDER_MID_COLUMNS =
  'id, order_number, product_id, product_slug, product_title, offer_id, offer_label, pieces_per_offer, quantity, total_pieces, unit_price_pkr, total_pkr, line_items, customer_name, customer_phone, city, delivery_address, payment_method, status, created_at, updated_at';

const ORDER_LEGACY_COLUMNS =
  'id, order_number, product_id, product_title, offer_id, offer_label, pieces_per_offer, quantity, total_pieces, unit_price_pkr, total_pkr, customer_name, customer_phone, city, delivery_address, payment_method, status, created_at, updated_at';

function isMissingColumnError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  if (err.code === '42703' || err.code === 'PGRST204') return true;
  const msg = (err.message || '').toLowerCase();
  return msg.includes('column') && msg.includes('does not exist');
}

async function fetchOrdersDirectFromSupabase(
  searchQ: string,
  statusFilter: string
): Promise<{ orders: OrderRecord[]; totalCount: number }> {
  if (!supabaseClient) {
    throw new Error('Supabase client is not configured.');
  }

  const safeQ = searchQ.replace(/[,().*%\\]/g, '').trim().slice(0, 60);

  const runOrdersQuery = (columns: string) => {
    let query = supabaseClient!
      .from('orders')
      .select(columns)
      .order('created_at', { ascending: false })
      .limit(300);

    if (statusFilter !== 'all') {
      query = query.eq('status', statusFilter);
    }

    if (safeQ) {
      query = query.or(
        `customer_name.ilike.%${safeQ}%,customer_phone.ilike.%${safeQ}%,order_number.ilike.%${safeQ}%`
      );
    }

    return query;
  };

  const [{ count: totalCount, error: countError }, initialListRes] = await Promise.all([
    supabaseClient.from('orders').select('id', { count: 'exact', head: true }),
    runOrdersQuery(ORDER_EXTENDED_COLUMNS),
  ]);

  let listRes = initialListRes;
  if (listRes.error && isMissingColumnError(listRes.error)) {
    listRes = await runOrdersQuery(ORDER_MID_COLUMNS);
  }
  if (listRes.error && isMissingColumnError(listRes.error)) {
    listRes = await runOrdersQuery(ORDER_LEGACY_COLUMNS);
  }

  if (listRes.error) {
    throw new Error(
      listRes.error.message || countError?.message || 'Failed to load orders.'
    );
  }

  const rows = (listRes.data || []) as unknown as OrderRecord[];
  return {
    orders: rows,
    totalCount:
      !countError && typeof totalCount === 'number'
        ? totalCount
        : rows.length,
  };
}

export function OrdersView() {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (searchQ.trim()) params.set('q', searchQ.trim());
      if (statusFilter !== 'all') params.set('status', statusFilter);

      const queryStr = params.toString();
      try {
        const res = await adminFetch<{ orders: OrderRecord[]; totalCount: number }>(
          `/api/admin/orders${queryStr ? `?${queryStr}` : ''}`
        );
        setOrders(res.orders || []);
        setTotalCount(res.totalCount ?? (res.orders || []).length);
      } catch (apiErr) {
        if (shouldFallbackToDirectSupabase(apiErr) && supabaseClient) {
          const direct = await fetchOrdersDirectFromSupabase(searchQ, statusFilter);
          setOrders(direct.orders);
          setTotalCount(direct.totalCount);
        } else {
          throw apiErr;
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, [searchQ, statusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadOrders();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [loadOrders]);

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingId(orderId);
    setStatusMessage(null);
    setError(null);
    try {
      let updatedOrder: OrderRecord | null = null;
      try {
        const res = await adminFetch<{ order: OrderRecord }>(
          `/api/admin/orders/${orderId}/status`,
          {
            method: 'PATCH',
            body: JSON.stringify({ status: nextStatus }),
          }
        );
        updatedOrder = res.order;
      } catch (apiErr) {
        if (shouldFallbackToDirectSupabase(apiErr) && supabaseClient) {
          let sbRes = await supabaseClient
            .from('orders')
            .update({ status: nextStatus, updated_at: new Date().toISOString() })
            .eq('id', orderId)
            .select(ORDER_EXTENDED_COLUMNS)
            .single();
          if (sbRes.error && isMissingColumnError(sbRes.error)) {
            sbRes = await supabaseClient
              .from('orders')
              .update({ status: nextStatus, updated_at: new Date().toISOString() })
              .eq('id', orderId)
              .select(ORDER_MID_COLUMNS)
              .single();
          }
          if (sbRes.error && isMissingColumnError(sbRes.error)) {
            sbRes = await supabaseClient
              .from('orders')
              .update({ status: nextStatus, updated_at: new Date().toISOString() })
              .eq('id', orderId)
              .select(ORDER_LEGACY_COLUMNS)
              .single();
          }
          if (sbRes.error) throw new Error(sbRes.error.message);
          updatedOrder = sbRes.data as OrderRecord;
        } else {
          throw apiErr;
        }
      }

      if (updatedOrder) {
        setOrders((prev) =>
          prev.map((row) => (row.id === orderId ? updatedOrder! : row))
        );
        setStatusMessage(
          `Order ${updatedOrder.order_number} marked as ${updatedOrder.status}.`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    setUpdatingId(orderId);
    setStatusMessage(null);
    setError(null);
    try {
      try {
        await adminFetch<{ deleted: boolean }>(`/api/admin/orders/${orderId}`, {
          method: 'DELETE',
        });
      } catch (apiErr) {
        if (shouldFallbackToDirectSupabase(apiErr) && supabaseClient) {
          const { error: sbErr } = await supabaseClient
            .from('orders')
            .delete()
            .eq('id', orderId);
          if (sbErr) throw new Error(sbErr.message);
        } else {
          throw apiErr;
        }
      }

      setOrders((prev) => prev.filter((row) => row.id !== orderId));
      setTotalCount((prev) => Math.max(0, prev - 1));
      setConfirmDeleteId(null);
      setStatusMessage(
        `Order ${target?.order_number || orderId} deleted permanently.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete order.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Total Orders Metric */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#07234B] tracking-tight">
            Cash on Delivery Orders
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            View received COD orders, search by customer name or phone, and update status.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-white border border-[#E5E7EB] rounded-lg px-4 py-2.5 flex items-baseline gap-2.5">
            <span className="text-xs font-medium text-[#64748B]">Total Orders</span>
            <span className="text-xl font-semibold text-[#07234B] tabular-nums">
              {totalCount}
            </span>
          </div>

          <button
            type="button"
            onClick={loadOrders}
            disabled={loading}
            aria-label="Refresh orders"
            className="h-10 px-3 rounded-lg bg-white border border-[#E5E7EB] text-xs font-medium text-[#07234B] hover:bg-[#F5F6F8] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Search & Status Filter */}
      <div className="bg-white border border-[#E5E7EB] rounded-lg p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative sm:col-span-2">
          <Search
            className="w-4 h-4 text-[#94A3B8] absolute left-3 top-3"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Search by customer name, phone number, or Order ID..."
            className="w-full h-10 pl-9 pr-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B] focus:outline-none focus:border-[#07234B]"
          />
        </div>

        <select
          aria-label="Filter by order status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 px-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B] bg-white focus:outline-none focus:border-[#07234B]"
        >
          <option value="all">All Statuses</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {statusMessage && (
        <div className="p-3.5 rounded-md border border-[#008B8B]/30 bg-[#008B8B]/5 text-xs text-[#07234B] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#008B8B] shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-4 rounded-md border border-red-200 bg-red-50 text-sm text-[#B91C1C] flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Orders Table */}
      <div className="bg-white border border-[#E5E7EB] rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-[#64748B]">Loading orders...</div>
        ) : orders.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">
            No orders found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-4 whitespace-nowrap">Order ID</th>
                  <th className="py-3 px-4 whitespace-nowrap">Customer Name</th>
                  <th className="py-3 px-4 whitespace-nowrap">Phone</th>
                  <th className="py-3 px-4 whitespace-nowrap">City</th>
                  <th className="py-3 px-4 min-w-[220px]">Delivery Address</th>
                  <th className="py-3 px-4 whitespace-nowrap">Product &amp; Qty</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Total Amount</th>
                  <th className="py-3 px-4 whitespace-nowrap">Order Date</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {orders.map((order) => (
                  <tr key={order.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-[#008B8B] tabular-nums whitespace-nowrap align-top">
                      {order.order_number}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#07234B] whitespace-nowrap align-top">
                      {order.customer_name}
                    </td>
                    <td className="py-3.5 px-4 text-[#475569] tabular-nums whitespace-nowrap align-top">
                      {order.customer_phone}
                    </td>
                    <td className="py-3.5 px-4 text-[#475569] whitespace-nowrap align-top">
                      {order.city}
                    </td>
                    <td className="py-3.5 px-4 text-[#475569] text-xs leading-relaxed max-w-[280px] align-top">
                      {order.delivery_address}
                    </td>
                    <td className="py-3.5 px-4 text-[#07234B] whitespace-nowrap align-top">
                      {Array.isArray(order.line_items) && order.line_items.length > 0 ? (
                        <div className="space-y-1">
                          {order.line_items.map((item, idx) => (
                            <div key={`${item.product_id || idx}-${item.offer_id || idx}`}>
                              <span className="font-medium block">
                                {item.product_title || order.product_title || 'Legacy Product'}
                              </span>
                              <span className="text-xs text-[#475569] tabular-nums block">
                                {item.offer_label || order.offer_label || '1 Piece'} ×{' '}
                                {item.quantity ?? order.quantity} (
                                {item.total_pieces ?? order.total_pieces}{' '}
                                {(item.total_pieces ?? order.total_pieces) === 1 ? 'pc' : 'pcs'})
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <>
                          <span className="font-medium block">
                            {order.product_title || 'Legacy Product'}
                          </span>
                          <span className="text-xs text-[#475569] tabular-nums">
                            {order.offer_label || '1 Piece'} × {order.quantity} (
                            {order.total_pieces} {order.total_pieces === 1 ? 'pc' : 'pcs'})
                          </span>
                        </>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-[#07234B] tabular-nums whitespace-nowrap align-top">
                      <div>{formatPkr(order.total_pkr)}</div>
                      {typeof order.delivery_fee_pkr === 'number' && (
                        <div
                          className={`text-[10px] font-medium mt-0.5 ${
                            order.delivery_fee_pkr > 0
                              ? 'text-[#C2410C]'
                              : 'text-[#008B8B]'
                          }`}
                        >
                          {order.delivery_fee_pkr > 0
                            ? `Incl. ${formatPkr(order.delivery_fee_pkr)} delivery`
                            : 'Free Delivery'}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-[#64748B] text-xs tabular-nums whitespace-nowrap align-top">
                      {new Date(order.created_at).toLocaleString('en-PK', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap align-top">
                      <div className="flex items-center gap-2">
                        <OrderStatusBadge status={order.status} />
                        <select
                          aria-label={`Update status for ${order.order_number}`}
                          value={order.status}
                          disabled={updatingId === order.id}
                          onChange={(e) =>
                            handleStatusChange(order.id, e.target.value as OrderStatus)
                          }
                          className="h-8 px-2 rounded border border-[#D1D5DB] text-xs text-[#07234B] bg-white focus:outline-none focus:border-[#07234B] disabled:opacity-50 cursor-pointer"
                        >
                          {ALL_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap align-top text-right">
                      {confirmDeleteId === order.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={updatingId === order.id}
                            onClick={() => void handleDeleteOrder(order.id)}
                            className="h-8 px-2.5 rounded bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-8 px-2 rounded border border-[#E5E7EB] text-xs text-[#64748B] hover:text-[#07234B] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={updatingId === order.id}
                          onClick={() => setConfirmDeleteId(order.id)}
                          aria-label={`Delete order ${order.order_number}`}
                          className="h-8 px-2.5 rounded border border-red-200 bg-red-50/50 hover:bg-red-50 disabled:opacity-50 text-[#B91C1C] text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
