import { MessageCircle, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useEffect } from 'react';
import { getCartItemKey } from '../context/StoreContext';
import { computeCartDeliveryFee } from '../data/catalog';
import { buildWhatsAppOrderUrl, formatPkr } from '../data/product';
import type { CartItem } from '../types/store';
import { ProductMediaImage } from './ProductMediaImage';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (itemKey: string, nextQuantity: number) => void;
  onRemoveItem: (itemKey: string) => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  isOpen,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
}: CartDrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const subtotalPkr = items.reduce(
    (sum, item) => sum + item.unitPricePkr * item.quantity,
    0
  );
  const deliveryFeePkr = computeCartDeliveryFee(items);
  const grandTotalPkr = subtotalPkr + deliveryFeePkr;
  const whatsappCartUrl = buildWhatsAppOrderUrl(items, undefined, deliveryFeePkr);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#07234B]/30 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <div className="relative z-10 w-full max-w-md bg-white h-full flex flex-col border-l border-[#E5E7EB]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#07234B]">Your Cart</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="w-10 h-10 rounded-md flex items-center justify-center text-[#64748B] hover:text-[#07234B] hover:bg-[#F5F6F8] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-10 h-10 text-[#CBD5E1] mb-3" aria-hidden="true" />
              <p className="text-sm font-medium text-[#07234B]">Your cart is empty</p>
              <p className="mt-1 text-xs text-[#64748B] max-w-[230px]">
                Add items from Daily Essentials, Tech &amp; Gadgets, or Health &amp; Wellness to get started.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 px-4 py-2 text-xs font-semibold text-[#07234B] border border-[#CBD5E1] rounded-md hover:bg-[#F5F6F8] transition-colors cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E5E7EB]">
              {items.map((item) => {
                const itemKey = getCartItemKey(item);
                return (
                  <li key={itemKey} className="py-4 first:pt-0 flex gap-4">
                    <div className="w-20 h-20 rounded-md overflow-hidden bg-[#F8FAFC] border border-[#E5E7EB] shrink-0 p-1">
                      <ProductMediaImage
                        src={item.imageSrc}
                        alt={item.title}
                        slug={item.slug}
                        className="w-full h-full object-contain"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-[#07234B] leading-snug">
                            {item.title}
                          </h3>
                          <p className="mt-0.5 text-xs text-[#64748B]">{item.offerLabel}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(itemKey)}
                          aria-label={`Remove ${item.title} from cart`}
                          className="p-1 text-[#94A3B8] hover:text-[#07234B] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center border border-[#D1D5DB] rounded-md h-8">
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(itemKey, item.quantity - 1)}
                            aria-label="Decrease item quantity"
                            className="w-8 h-full flex items-center justify-center text-[#07234B] hover:bg-[#F5F6F8] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <span className="w-8 text-center text-xs font-semibold text-[#07234B] tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQuantity(itemKey, Math.min(20, item.quantity + 1))
                            }
                            aria-label="Increase item quantity"
                            className="w-8 h-full flex items-center justify-center text-[#07234B] hover:bg-[#F5F6F8] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <span className="text-sm font-semibold text-[#07234B] tabular-nums">
                          {formatPkr(item.unitPricePkr * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer Summary */}
        {items.length > 0 && (
          <div className="px-6 py-5 border-t border-[#E5E7EB] bg-[#F8FAFC] space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex items-center justify-between text-[#475569]">
                <span>Subtotal</span>
                <span className="font-medium text-[#07234B] tabular-nums">
                  {formatPkr(subtotalPkr)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#475569]">
                <span>Delivery</span>
                <span
                  className={`font-medium tabular-nums ${
                    deliveryFeePkr > 0 ? 'text-[#07234B]' : 'text-[#008B8B]'
                  }`}
                >
                  {deliveryFeePkr > 0 ? formatPkr(deliveryFeePkr) : 'Free Delivery'}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#07234B] font-semibold text-base pt-1.5 border-t border-[#E5E7EB]">
                <span>Total</span>
                <span className="tabular-nums">{formatPkr(grandTotalPkr)}</span>
              </div>
              <p className="text-xs text-[#64748B]">
                Cash on Delivery · Allow to Open parcel before paying
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={onProceedToCheckout}
                className="w-full min-h-[48px] rounded-md bg-[#07234B] hover:bg-[#051A38] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Proceed to Checkout
              </button>

              <a
                href={whatsappCartUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[48px] px-4 rounded-md border border-[#15803D] bg-[#F0FDF4] hover:bg-[#DCFCE7] text-[#166534] text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Order on WhatsApp</span>
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
