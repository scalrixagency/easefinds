import { MessageCircle, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { computeCartDeliveryFee } from '../data/catalog';
import {
  buildWhatsAppChatUrl,
  buildWhatsAppOrderUrl,
  formatPkr,
  STORE_CONTACT,
} from '../data/product';
import type { CartItem } from '../types/store';

interface WhatsAppFloatingWidgetProps {
  productTitle: string;
  items: CartItem[];
  totalPkr: number;
}

export function WhatsAppFloatingWidget({
  productTitle,
  items,
  totalPkr,
}: WhatsAppFloatingWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const deliveryFeePkr = computeCartDeliveryFee(items);
  const orderUrl = buildWhatsAppOrderUrl(items, undefined, deliveryFeePkr);
  const chatUrl = buildWhatsAppChatUrl(productTitle);
  const summaryLabel = items
    .map((item) => `${item.offerLabel} × ${item.quantity}`)
    .join(' + ');

  return (
    <>
      {isOpen && (
        <div
          role="dialog"
          aria-label="WhatsApp quick order and support"
          className="fixed bottom-[138px] md:bottom-[76px] right-4 z-40 w-[calc(100vw-2rem)] max-w-[320px] rounded-lg border border-[#E5E7EB] bg-white shadow-lg overflow-hidden"
        >
          <div className="px-4 py-3 bg-[#07234B] text-white flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">EaseFinds.pk Support</p>
              <p className="text-xs text-white/80 tabular-nums">
                WhatsApp · {STORE_CONTACT.whatsappNumberDisplay}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close WhatsApp popup"
              className="w-9 h-9 rounded-md flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="p-4 space-y-3">
            <div className="rounded-md border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs text-[#475569] space-y-1">
              <p className="font-semibold text-[#07234B] truncate">{productTitle}</p>
              <p className="tabular-nums">
                {summaryLabel} —{' '}
                <strong className="text-[#07234B]">{formatPkr(totalPkr)}</strong>
              </p>
            </div>

            <div className="space-y-2">
              <a
                href={orderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[44px] px-4 rounded-md bg-[#16A34A] hover:bg-[#15803D] active:scale-[0.98] text-white text-sm font-semibold transition-all duration-150 inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Order on WhatsApp</span>
              </a>

              <a
                href={chatUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[44px] px-4 rounded-md border border-[#E5E7EB] bg-white hover:bg-[#F8FAFC] active:scale-[0.98] text-[#07234B] text-xs font-semibold transition-all duration-150 inline-flex items-center justify-center gap-2"
              >
                <span>Start WhatsApp Chat</span>
              </a>
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? 'Close WhatsApp popup' : 'Chat or order on WhatsApp'}
        aria-expanded={isOpen}
        className="fixed bottom-[82px] md:bottom-5 right-4 z-40 w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white shadow-md flex items-center justify-center transition-all duration-150 hover:scale-[1.04] active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#07234B]"
      >
        {isOpen ? (
          <X className="w-5 h-5" aria-hidden="true" />
        ) : (
          <MessageCircle className="w-5 h-5" aria-hidden="true" />
        )}
      </button>
    </>
  );
}
