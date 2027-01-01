import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Package,
  RefreshCw,
  ShoppingCart,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatPkr } from '../../data/product';
import { supabaseClient } from '../../lib/supabaseClient';
import type { OrderRecord } from '../../types/store';
import { AdminApiError, adminFetch } from '../api';
import { OrderStatusBadge } from '../components/StatusBadge';

interface OverviewResponse {
  totalOrders: number;
  newOrders: number;
  deliveredOrders: number;
  recentOrders: Array<
    Pick<
      OrderRecord,
      | 'id'
      | 'order_number'
      | 'product_slug'
      | 'product_title'
      | 'offer_label'
      | 'quantity'
      | 'total_pieces'
      | 'total_pkr'
      | 'line_items'
      | 'customer_name'
      | 'customer_phone'
      | 'city'
      | 'status'
      | 'created_at'
    >
  >;
}

async function fetchOverviewDirectFromSupabase(): Promise<OverviewResponse> {
  if (!supabaseClient) {
    throw new Error('Supabase client is not configured.');
  }

  const EXTENDED_RECENT_COLS =
    'id, order_number, product_slug, product_title, offer_label, quantity, total_pieces, total_pkr, line_items, customer_name, customer_phone, city, status, created_at';
  const LEGACY_RECENT_COLS =
    'id, order_number, product_title, offer_label, quantity, total_pieces, total_pkr, customer_name, customer_phone, city, status, created_at';

  const [totalRes, newRes, deliveredRes, initialRecentRes] = await Promise.all([
    supabaseClient.from('orders').select('id', { count: 'exact', head: true }),
    supabaseClient
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'New'),
    supabaseClient
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'Delivered'),
    supabaseClient
      .from('orders')
      .select(EXTENDED_RECENT_COLS)
      .order('created_at', { ascending: false })
      .limit(5),
  ]);

  let recentRes: {
    data: unknown;
    error: { code?: string; message?: string } | null;
  } = initialRecentRes;
  if (
    recentRes.error &&
    (recentRes.error.code === '42703' ||
      recentRes.error.code === 'PGRST204' ||
      (recentRes.error.message || '').toLowerCase().includes('does not exist'))
  ) {
    recentRes = await supabaseClient
      .from('orders')
      .select(LEGACY_RECENT_COLS)
      .order('created_at', { ascending: false })
      .limit(5);
  }

  if (totalRes.error || newRes.error || deliveredRes.error || recentRes.error) {
    throw new Error(
      recentRes.error?.message ||
        totalRes.error?.message ||
        'Failed to load overview metrics.'
    );
  }

  return {
    totalOrders: totalRes.count ?? 0,
    newOrders: newRes.count ?? 0,
    deliveredOrders: deliveredRes.count ?? 0,
    recentOrders: (recentRes.data || []) as OverviewResponse['recentOrders'],
  };
}

export function OverviewView() {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      try {
        const res = await adminFetch<OverviewResponse>('/api/admin/overview');
        setData(res);
      } catch (apiErr) {
        const msg = apiErr instanceof Error ? apiErr.message : '';
        const isServerOrProxyFailure =
          msg.startsWith('Unexpected server response') ||
          msg.includes('Failed to fetch') ||
          (apiErr instanceof AdminApiError && apiErr.status >= 500);
        if (isServerOrProxyFailure && supabaseClient) {
          const direct = await fetchOverviewDirectFromSupabase();
          setData(direct);
        } else {
          throw apiErr;
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#07234B] tracking-tight">
            Admin Overview
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Quick summary of EaseFinds.pk Cash on Delivery orders and store activity.
          </p>
        </div>

        <button
          type="button"
          onClick={loadOverview}
          disabled={loading}
          className="h-9 px-3 rounded-md bg-white border border-[#E5E7EB] text-xs font-medium text-[#07234B] hover:bg-[#F5F6F8] inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-md border border-red-200 bg-red-50 text-sm text-[#B91C1C] flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Key Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E5E7EB] rounded-lg p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Total Orders</span>
            <ShoppingCart className="w-4 h-4 text-[#07234B]" aria-hidden="true" />
          </div>
          <div className="mt-2.5 text-3xl font-semibold text-[#07234B] tabular-nums">
            {loading && !data ? '—' : data?.totalOrders ?? 0}
          </div>
          <p className="mt-1 text-xs text-[#64748B]">All received COD orders</p>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-lg p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">New Orders</span>
            <Clock className="w-4 h-4 text-[#F47D15]" aria-hidden="true" />
          </div>
          <div className="mt-2.5 text-3xl font-semibold text-[#07234B] tabular-nums">
            {loading && !data ? '—' : data?.newOrders ?? 0}
          </div>
          <p className="mt-1 text-xs text-[#64748B]">Awaiting confirmation</p>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-lg p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">
              Delivered Orders
            </span>
            <CheckCircle2 className="w-4 h-4 text-[#008B8B]" aria-hidden="true" />
          </div>
          <div className="mt-2.5 text-3xl font-semibold text-[#07234B] tabular-nums">
            {loading && !data ? '—' : data?.deliveredOrders ?? 0}
          </div>
          <p className="mt-1 text-xs text-[#64748B]">Successfully completed</p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          to="/admin/orders"
          className="bg-white border border-[#E5E7EB] hover:border-[#008B8B] rounded-lg p-5 flex items-center justify-between transition-colors"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-md bg-[#F0FDFA] text-[#008B8B] flex items-center justify-center shrink-0">
              <ShoppingCart className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#07234B]">Manage Orders</h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                View customer details, search orders, and update delivery status
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
        </Link>

        <Link
          to="/admin/products"
          className="bg-white border border-[#E5E7EB] hover:border-[#008B8B] rounded-lg p-5 flex items-center justify-between transition-colors"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-md bg-[#F8FAFC] text-[#07234B] flex items-center justify-center shrink-0">
              <Package className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#07234B]">Edit Product</h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Update title, description, images, pricing, and active status
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
        </Link>
      </div>

      {/* Recent Orders */}
      <div className="bg-white border border-[#E5E7EB] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#07234B]">Recent Orders</h2>
          <Link
            to="/admin/orders"
            className="text-xs font-medium text-[#008B8B] hover:text-[#07234B] transition-colors"
          >
            View all →
          </Link>
        </div>

        {loading && !data ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading...</div>
        ) : !data || data.recentOrders.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748B]">
            No orders received yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-4">Order ID</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">City</th>
                  <th className="py-3 px-4">Product &amp; Qty</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {data.recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-4 font-semibold text-[#008B8B] tabular-nums whitespace-nowrap">
                      {order.order_number}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-medium text-[#07234B] block">
                        {order.customer_name}
                      </span>
                      <span className="text-xs text-[#64748B] tabular-nums">
                        {order.customer_phone}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[#475569] whitespace-nowrap">
                      {order.city}
                    </td>
                    <td className="py-3 px-4 text-[#07234B] whitespace-nowrap">
                      {Array.isArray(order.line_items) && order.line_items.length > 0 ? (
                        <div className="space-y-0.5">
                          {order.line_items.map((item, idx) => (
                            <div key={`${item.product_id || idx}-${item.offer_id || idx}`}>
                              <span className="font-medium block">
                                {item.product_title || order.product_title || 'Legacy Product'}
                              </span>
                              <span className="text-xs text-[#64748B]">
                                {item.offer_label || order.offer_label || '1 Piece'} ×{' '}
                                {item.quantity ?? order.quantity}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <>
                          <span className="font-medium block">
                            {order.product_title || 'Legacy Product'}
                          </span>
                          <span className="text-xs text-[#64748B]">
                            {order.offer_label || '1 Piece'} × {order.quantity}
                          </span>
                        </>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-[#07234B] tabular-nums whitespace-nowrap">
                      {formatPkr(order.total_pkr)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="py-3 px-4 text-xs text-[#64748B] tabular-nums whitespace-nowrap">
                      {new Date(order.created_at).toLocaleDateString('en-PK')}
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
