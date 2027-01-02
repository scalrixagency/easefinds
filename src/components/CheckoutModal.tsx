import { Check, CheckCircle2, Copy, Loader2, MessageCircle, PackageOpen, Truck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { computeCartDeliveryFee } from '../data/catalog';
import {
  buildWhatsAppOrderConfirmationMessage,
  buildWhatsAppOrderConfirmationUrl,
  buildWhatsAppOrderUrl,
  formatPkr,
} from '../data/product';
import {
  BLOCKED_DEPLOYMENT_MESSAGE,
  isOrderDeploymentAllowed,
} from '../lib/deploymentGuard';
import {
  type CheckoutValidationErrors,
  submitOrder,
  validateCheckoutForm,
} from '../services/checkoutService';
import type {
  CartItem,
  CheckoutFormData,
  OrderConfirmation,
} from '../types/store';

interface CheckoutModalProps {
  isOpen: boolean;
  items: CartItem[];
  onClose: () => void;
  onOrderSuccess: (confirmation: OrderConfirmation) => void;
}

const INITIAL_FORM: CheckoutFormData = {
  fullName: '',
  phone: '',
  city: '',
  address: '',
};

export function CheckoutModal({
  isOpen,
  items,
  onClose,
  onOrderSuccess,
}: CheckoutModalProps) {
  const [formData, setFormData] = useState<CheckoutFormData>(INITIAL_FORM);
  const [errors, setErrors] = useState<CheckoutValidationErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);
  const [confirmedItems, setConfirmedItems] = useState<CartItem[]>([]);
  const [copiedConfirmation, setCopiedConfirmation] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      setConfirmation(null);
      setConfirmedItems([]);
      setCopiedConfirmation(false);
      setErrors({});
      setSubmitError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const subtotalPkr = items.reduce(
    (sum, item) => sum + item.unitPricePkr * item.quantity,
    0
  );
  const deliveryFeePkr = computeCartDeliveryFee(items);
  const totalPkr = subtotalPkr + deliveryFeePkr;
  const whatsappOrderUrl = buildWhatsAppOrderUrl(items, formData, deliveryFeePkr);

  const handleFieldChange = (field: keyof CheckoutFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (field in errors) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const deploymentAllowed = isOrderDeploymentAllowed();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!deploymentAllowed) {
      setSubmitError(BLOCKED_DEPLOYMENT_MESSAGE);
      return;
    }

    const validationErrors = validateCheckoutForm(formData);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const apiItems: CartItem[] = [];
    for (const item of items) {
      const qty = Math.max(1, Math.round(item.quantity));
      const bundles = Math.floor(qty / 2);
      const singles = qty % 2;
      const lowerLabel = (item.offerLabel || '').toLowerCase();
      const isPair = lowerLabel.includes('pair');
      const isSet = lowerLabel.includes('set');

      if (bundles > 0) {
        apiItems.push({
          ...item,
          offerId: 'bundle-2',
          offerLabel: isPair ? '2 Pairs' : isSet ? '2 Sets' : '2 Pieces',
          quantity: bundles,
        });
      }
      if (singles > 0) {
        apiItems.push({
          ...item,
          offerId: 'single',
          offerLabel: isPair ? '1 Pair' : isSet ? '1 Set' : '1 Piece',
          quantity: singles,
        });
      }
    }

    setIsSubmitting(true);
    const itemsSnapshot = items.map((item) => ({ ...item }));
    try {
      const result = await submitOrder(formData, apiItems.length > 0 ? apiItems : items);
      const confirmedDeliveryFee =
        typeof result.deliveryFeePkr === 'number' &&
        Number.isFinite(result.deliveryFeePkr) &&
        result.deliveryFeePkr >= 0
          ? Number(result.deliveryFeePkr.toFixed(2))
          : Number(Math.max(0, deliveryFeePkr).toFixed(2));
      const confirmedSubtotal =
        typeof result.subtotalPkr === 'number' &&
        Number.isFinite(result.subtotalPkr) &&
        result.subtotalPkr >= 0
          ? Number(result.subtotalPkr.toFixed(2))
          : Number(Math.max(0, subtotalPkr).toFixed(2));
      const hasValidResultTotal =
        typeof result.totalPkr === 'number' &&
        Number.isFinite(result.totalPkr) &&
        result.totalPkr >= 0;
      const confirmedOrder: OrderConfirmation = {
        ...result,
        metaCurrency: result.metaCurrency === 'PKR' ? 'PKR' : 'PKR',
        subtotalPkr: confirmedSubtotal,
        deliveryFeePkr: confirmedDeliveryFee,
        totalPkr: hasValidResultTotal
          ? Number(result.totalPkr.toFixed(2))
          : Number(Math.max(0, confirmedSubtotal + confirmedDeliveryFee).toFixed(2)),
      };
      setConfirmedItems(itemsSnapshot);
      setConfirmation(confirmedOrder);
      onOrderSuccess(confirmedOrder);
      setFormData(INITIAL_FORM);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to place your order right now. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Cash on Delivery Checkout"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#07234B]/40"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Container */}
      <div className="relative z-10 w-full max-w-xl bg-white rounded-lg border border-[#E5E7EB] overflow-hidden my-auto">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#07234B]">
              {confirmation ? 'Order Confirmed' : 'Cash on Delivery Checkout'}
            </h2>
            {!confirmation && (
              <p className="text-xs text-[#64748B] mt-0.5">
                Pay cash on arrival · Allow to Open parcel before paying
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="w-10 h-10 rounded-md flex items-center justify-center shrink-0 text-[#64748B] hover:text-[#07234B] hover:bg-[#F5F6F8] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        {confirmation ? (
          <div className="p-5 sm:p-7 space-y-5 max-h-[84vh] overflow-y-auto">
            <div className="flex items-start gap-3">
              <CheckCircle2
                className="w-6 h-6 text-[#008B8B] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-[#07234B]">
                  Thank you, {confirmation.customer?.fullName || 'Customer'}! Your order has been received.
                </p>
                <p className="mt-1 text-sm text-[#475569]">
                  Your Order ID is{' '}
                  <span className="font-semibold text-[#07234B] tabular-nums">
                    {confirmation.orderReference}
                  </span>
                  . Please keep your phone available for Cash on Delivery confirmation.
                </p>
              </div>
            </div>

            <div className="rounded-md border border-[#E5E7EB] bg-[#F8FAFC] p-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Order ID</span>
                <span className="font-semibold text-[#07234B] tabular-nums">
                  {confirmation.orderReference}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Status</span>
                <span className="font-semibold text-[#008B8B]">Confirmed · Cash on Delivery</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Subtotal</span>
                <span className="font-medium text-[#07234B] tabular-nums">
                  {formatPkr(confirmation.subtotalPkr ?? subtotalPkr)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Delivery Fee</span>
                <span
                  className={`font-medium tabular-nums ${
                    (confirmation.deliveryFeePkr ?? deliveryFeePkr) > 0
                      ? 'text-[#07234B]'
                      : 'text-[#008B8B]'
                  }`}
                >
                  {(confirmation.deliveryFeePkr ?? deliveryFeePkr) > 0
                    ? formatPkr(confirmation.deliveryFeePkr ?? deliveryFeePkr)
                    : 'Free Delivery'}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#E5E7EB]">
                <span className="font-semibold text-[#07234B]">Total Payable on Delivery</span>
                <span className="font-semibold text-[#07234B] tabular-nums">
                  {formatPkr(confirmation.totalPkr ?? totalPkr)}
                </span>
              </div>
            </div>

            <div className="text-xs text-[#64748B] space-y-1">
              <p className="font-medium text-[#07234B]">Delivery Details</p>
              <p>
                {confirmation.customer?.address || ''}
                {confirmation.customer?.city ? `, ${confirmation.customer.city}` : ''}
              </p>
              <p>Contact: {confirmation.customer?.phone || ''}</p>
            </div>

            {/* WhatsApp Order Confirmation Message Flow (+92 312 3009968) */}
            {(() => {
              const displayItems = confirmedItems.length > 0 ? confirmedItems : items;
              const orderTotal = confirmation.totalPkr ?? totalPkr;
              const orderDeliveryFee = confirmation.deliveryFeePkr ?? deliveryFeePkr;
              const confirmationMessage = buildWhatsAppOrderConfirmationMessage({
                orderReference: confirmation.orderReference,
                items: displayItems,
                deliveryFeePkr: orderDeliveryFee,
                totalPkr: orderTotal,
                customer: confirmation.customer,
              });
              const confirmationWaUrl = buildWhatsAppOrderConfirmationUrl({
                orderReference: confirmation.orderReference,
                items: displayItems,
                deliveryFeePkr: orderDeliveryFee,
                totalPkr: orderTotal,
                customer: confirmation.customer,
              });

              const handleCopyConfirmation = () => {
                if (typeof navigator !== 'undefined' && navigator.clipboard) {
                  void navigator.clipboard.writeText(confirmationMessage);
                  setCopiedConfirmation(true);
                  window.setTimeout(() => setCopiedConfirmation(false), 1800);
                }
              };

              return (
                <div className="rounded-md border border-[#16A34A]/30 bg-[#F0FDF4] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#166534]">
                      WhatsApp Order Confirmation (0312 3009968)
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyConfirmation}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#166534] hover:underline cursor-pointer"
                    >
                      {copiedConfirmation ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy Details</span>
                        </>
                      )}
                    </button>
                  </div>

                  <p className="text-xs text-[#15803D] leading-relaxed">
                    Open WhatsApp to receive &amp; confirm your dispatch details directly with
                    EaseFinds.pk (+92 312 3009968).
                  </p>

                  <a
                    href={confirmationWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[44px] px-4 rounded-md bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Send Confirmation on WhatsApp</span>
                  </a>
                </div>
              );
            })()}

            <button
              type="button"
              onClick={onClose}
              className="w-full h-11 rounded-md bg-[#07234B] hover:bg-[#051A38] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Return to Store
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="p-4 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto"
          >
            {/* Order Summary */}
            <div className="rounded-md border border-[#E5E7EB] bg-[#F8FAFC] p-4 space-y-3">
              <div className="text-xs font-semibold text-[#07234B]">Order Summary</div>
              <ul className="space-y-2">
                {items.map((item) => (
                  <li
                    key={`${item.productId || item.slug || item.title}-${item.offerId}`}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="text-[#475569] min-w-0">
                      <span className="font-medium text-[#07234B]">{item.title}</span>
                      <span className="text-xs text-[#64748B] block">
                        {item.offerLabel} × {item.quantity}
                      </span>
                    </div>
                    <span className="font-semibold text-[#07234B] tabular-nums shrink-0">
                      {formatPkr(item.unitPricePkr * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="pt-2.5 border-t border-[#E5E7EB] space-y-1.5 text-xs text-[#475569]">
                <div className="flex items-center justify-between">
                  <span>Subtotal</span>
                  <span className="font-medium text-[#07234B] tabular-nums">
                    {formatPkr(subtotalPkr)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#008B8B]" aria-hidden="true" />
                    Delivery Fee
                  </span>
                  <span
                    className={`font-medium tabular-nums ${
                      deliveryFeePkr > 0 ? 'text-[#07234B]' : 'text-[#008B8B]'
                    }`}
                  >
                    {deliveryFeePkr > 0 ? formatPkr(deliveryFeePkr) : 'Free Delivery'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#475569]">
                  <span className="inline-flex items-center gap-1.5">
                    <PackageOpen className="w-3.5 h-3.5 text-[#008B8B]" aria-hidden="true" />
                    Allow to Open Parcel
                  </span>
                  <span className="text-[#008B8B] font-medium">Included</span>
                </div>
              </div>

              <div className="pt-2 border-t border-[#E5E7EB] flex items-center justify-between text-sm font-semibold text-[#07234B]">
                <span>Total Payable on Delivery</span>
                <span className="tabular-nums">{formatPkr(totalPkr)}</span>
              </div>
            </div>

            {/* Customer Fields (Full Name, Phone, City, Complete Delivery Address) */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="checkout-full-name"
                    className="block text-xs font-medium text-[#07234B] mb-1.5"
                  >
                    Full Name <span className="text-[#F47D15]">*</span>
                  </label>
                  <input
                    id="checkout-full-name"
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={(e) => handleFieldChange('fullName', e.target.value)}
                    placeholder="e.g. Ali Raza"
                    className="w-full h-11 px-3 rounded-md border border-[#D1D5DB] text-base sm:text-sm text-[#07234B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#07234B] focus:ring-1 focus:ring-[#07234B]"
                  />
                  {errors.fullName && (
                    <p className="mt-1 text-xs text-[#B91C1C]">{errors.fullName}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="checkout-phone"
                    className="block text-xs font-medium text-[#07234B] mb-1.5"
                  >
                    Phone Number <span className="text-[#F47D15]">*</span>
                  </label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={(e) => handleFieldChange('phone', e.target.value)}
                    placeholder="03XX-XXXXXXX"
                    className="w-full h-11 px-3 rounded-md border border-[#D1D5DB] text-base sm:text-sm text-[#07234B] placeholder:text-[#94A3B8] tabular-nums focus:outline-none focus:border-[#07234B] focus:ring-1 focus:ring-[#07234B]"
                  />
                  {errors.phone && (
                    <p className="mt-1 text-xs text-[#B91C1C]">{errors.phone}</p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="checkout-city"
                  className="block text-xs font-medium text-[#07234B] mb-1.5"
                >
                  City <span className="text-[#F47D15]">*</span>
                </label>
                <input
                  id="checkout-city"
                  type="text"
                  required
                  value={formData.city}
                  onChange={(e) => handleFieldChange('city', e.target.value)}
                  placeholder="e.g. Lahore, Karachi, Islamabad"
                  className="w-full h-11 px-3 rounded-md border border-[#D1D5DB] text-base sm:text-sm text-[#07234B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#07234B] focus:ring-1 focus:ring-[#07234B]"
                />
                {errors.city && (
                  <p className="mt-1 text-xs text-[#B91C1C]">{errors.city}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="checkout-address"
                  className="block text-xs font-medium text-[#07234B] mb-1.5"
                >
                  Complete Delivery Address <span className="text-[#F47D15]">*</span>
                </label>
                <textarea
                  id="checkout-address"
                  rows={2}
                  required
                  value={formData.address}
                  onChange={(e) => handleFieldChange('address', e.target.value)}
                  placeholder="House / Flat No., Street, Area / Sector, Nearby Landmark"
                  className="w-full p-3 rounded-md border border-[#D1D5DB] text-base sm:text-sm text-[#07234B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#07234B] focus:ring-1 focus:ring-[#07234B] resize-none"
                />
                {errors.address && (
                  <p className="mt-1 text-xs text-[#B91C1C]">{errors.address}</p>
                )}
              </div>
            </div>

            {(!deploymentAllowed || submitError) && (
              <p
                className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-[#B91C1C]"
                role="alert"
              >
                {submitError || BLOCKED_DEPLOYMENT_MESSAGE}
              </p>
            )}

            <div className="space-y-2.5">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[48px] px-4 rounded-md bg-[#07234B] hover:bg-[#051A38] disabled:opacity-70 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Confirming Order...</span>
                  </>
                ) : (
                  <span>Place Cash on Delivery Order — {formatPkr(totalPkr)}</span>
                )}
              </button>

              <a
                href={whatsappOrderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[48px] px-4 rounded-md border border-[#15803D] bg-[#F0FDF4] hover:bg-[#DCFCE7] text-[#166534] text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Order on WhatsApp</span>
              </a>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
