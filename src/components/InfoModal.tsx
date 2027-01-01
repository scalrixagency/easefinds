import { CheckCircle2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { STORE_CONTACT } from '../data/product';
import type { ModalInfoType } from '../types/store';

interface InfoModalProps {
  modalType: ModalInfoType;
  onClose: () => void;
}

export function InfoModal({ modalType, onClose }: InfoModalProps) {
  const [contactSent, setContactSent] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactMessage, setContactMessage] = useState('');

  useEffect(() => {
    if (!modalType) return;
    setContactSent(false);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalType, onClose]);

  if (!modalType) return null;

  const titles: Record<Exclude<ModalInfoType, null>, string> = {
    about: 'About EaseFinds.pk',
    contact: 'Contact EaseFinds.pk',
    privacy: 'Privacy Policy',
    returns: 'Return and Refund Policy',
    terms: 'Terms and Conditions',
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactMessage.trim()) return;
    setContactSent(true);
    setContactName('');
    setContactPhone('');
    setContactMessage('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={titles[modalType]}
    >
      <div
        className="fixed inset-0 bg-[#07234B]/35"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-lg bg-white rounded-lg border border-[#E5E7EB] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#07234B]">
            {titles[modalType]}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-9 h-9 rounded-md flex items-center justify-center text-[#64748B] hover:text-[#07234B] hover:bg-[#F5F6F8] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 max-h-[82vh] overflow-y-auto text-sm text-[#475569] leading-relaxed space-y-4">
          {modalType === 'about' && (
            <>
              <p>
                <strong className="text-[#07234B]">EaseFinds.pk</strong> — Discover More.
                Live Easier. We bring practical, easy-to-use everyday household essentials
                with straightforward pricing and Cash on Delivery.
              </p>
              <p>
                Every order includes clear product details so you know exactly what fits
                your daily routine before ordering.
              </p>
            </>
          )}

          {modalType === 'contact' && (
            <>
              <div className="rounded-md bg-[#F8FAFC] border border-[#E5E7EB] p-4 space-y-1.5 text-xs">
                <p>
                  <span className="font-medium text-[#07234B]">WhatsApp:</span>{' '}
                  <a
                    href={STORE_CONTACT.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#008B8B] hover:underline font-medium tabular-nums"
                  >
                    {STORE_CONTACT.whatsappNumberDisplay}
                  </a>
                </p>
                <p>
                  <span className="font-medium text-[#07234B]">Coverage:</span>{' '}
                  {STORE_CONTACT.deliveryCoverageNote}
                </p>
              </div>

              {contactSent ? (
                <div className="flex items-start gap-2.5 p-4 rounded-md border border-[#E5E7EB] bg-[#F8FAFC]">
                  <CheckCircle2
                    className="w-5 h-5 text-[#008B8B] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-medium text-[#07234B]">Message recorded</p>
                    <p className="mt-0.5 text-xs text-[#475569]">
                      Thank you for reaching out to EaseFinds.pk.
                    </p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleContactSubmit} className="space-y-3">
                  <div>
                    <label
                      htmlFor="contact-name"
                      className="block text-xs font-medium text-[#07234B] mb-1"
                    >
                      Your Name
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Full name"
                      className="w-full h-10 px-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B] focus:outline-none focus:border-[#07234B]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="contact-phone"
                      className="block text-xs font-medium text-[#07234B] mb-1"
                    >
                      Phone / WhatsApp Number
                    </label>
                    <input
                      id="contact-phone"
                      type="tel"
                      required
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="03XX-XXXXXXX"
                      className="w-full h-11 px-3 rounded-md border border-[#D1D5DB] text-base sm:text-sm text-[#07234B] focus:outline-none focus:border-[#07234B]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="contact-msg"
                      className="block text-xs font-medium text-[#07234B] mb-1"
                    >
                      Message
                    </label>
                    <textarea
                      id="contact-msg"
                      rows={3}
                      required
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder="How can we help?"
                      className="w-full p-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B] focus:outline-none focus:border-[#07234B] resize-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full h-10 rounded-md bg-[#07234B] hover:bg-[#051A38] text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Send Message
                  </button>
                </form>
              )}
            </>
          )}

          {modalType === 'privacy' && (
            <>
              <p>
                EaseFinds.pk collects only the name, phone number, city, and delivery
                address submitted at checkout to process and deliver your Cash on Delivery
                order.
              </p>
              <p>
                Customer contact information is used solely for order confirmation and
                parcel delivery coordination.
              </p>
            </>
          )}

          {modalType === 'returns' && (
            <>
              <p>
                All orders include an <strong className="text-[#07234B]">Allow to Open</strong> parcel
                check so you can inspect your item before paying on delivery.
              </p>
              <p>
                If you receive a damaged, defective, or incorrect product, contact us on
                WhatsApp at{' '}
                <a
                  href={STORE_CONTACT.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#008B8B] hover:underline font-medium tabular-nums"
                >
                  {STORE_CONTACT.whatsappNumberDisplay}
                </a>{' '}
                within 7 days of delivery with your Order ID and original packaging for a
                replacement or refund.
              </p>
            </>
          )}

          {modalType === 'terms' && (
            <>
              <p>
                By placing an order on <strong className="text-[#07234B]">EaseFinds.pk</strong>,
                you agree to these terms covering all products across our multi-category
                storefront, including Daily Essentials, Tech &amp; Gadgets, and Health &amp;
                Wellness.
              </p>
              <p>
                <strong className="text-[#07234B]">Orders &amp; Cash on Delivery:</strong>{' '}
                Orders are dispatched across serviceable cities in Pakistan on a Cash on
                Delivery (COD) basis. Please ensure your name, mobile number, city, and
                complete delivery address are accurate so our team can confirm and deliver
                your parcel smoothly.
              </p>
              <p>
                <strong className="text-[#07234B]">Delivery Charges:</strong> Free Delivery
                applies on eligible items; where a delivery charge applies to a product, the
                exact fee and grand total payable on delivery are clearly displayed on the
                product page, cart, and checkout summary before you confirm your order.
              </p>
              <p>
                <strong className="text-[#07234B]">Allow to Open Inspection:</strong> All
                EaseFinds.pk orders include parcel inspection upon arrival so you can check
                your items before paying the rider.
              </p>
              <p>
                <strong className="text-[#07234B]">Pricing &amp; Bundle Offers:</strong>{' '}
                Displayed prices are in PKR and any 2+ piece bundle savings are applied
                automatically at checkout. Historical orders retain the exact price, package,
                and delivery fee shown when placed.
              </p>
              <p>
                <strong className="text-[#07234B]">Returns &amp; Replacements:</strong> If
                an item arrives damaged, defective, or incorrect, contact us on WhatsApp at{' '}
                <a
                  href={STORE_CONTACT.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#008B8B] hover:underline font-medium tabular-nums"
                >
                  {STORE_CONTACT.whatsappNumberDisplay}
                </a>{' '}
                within 7 days of delivery with your Order ID and original packaging for a
                replacement or refund.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
