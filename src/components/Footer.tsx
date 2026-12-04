import { MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BRAND_LOGO_SRC, STORE_CONTACT } from '../data/product';
import type { ModalInfoType } from '../types/store';

interface FooterProps {
  onOpenInfoModal: (type: Exclude<ModalInfoType, null>) => void;
}

export function Footer({ onOpenInfoModal }: FooterProps) {
  return (
    <footer className="border-t border-[#E5E7EB] bg-white">
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-28 md:py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          {/* Brand Column */}
          <div>
            <img
              src={BRAND_LOGO_SRC}
              alt="EaseFinds.pk"
              referrerPolicy="no-referrer"
              className="h-14 w-auto object-contain"
            />
            <p className="mt-3 text-sm font-medium text-[#07234B]">
              Discover More. Live Easier.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <a
                href={STORE_CONTACT.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] text-sm font-medium text-[#475569] hover:text-[#07234B] transition-colors"
              >
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="w-4 h-4 fill-current text-[#07234B] shrink-0"
                >
                  <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
                </svg>
                <span>Facebook</span>
              </a>

              <a
                href={STORE_CONTACT.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] text-sm font-medium text-[#475569] hover:text-[#07234B] transition-colors"
              >
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="w-4 h-4 stroke-current fill-none text-[#07234B] shrink-0"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
                <span>Instagram</span>
              </a>
            </div>
          </div>

          {/* Contact Information */}
          <div>
            <h2 className="text-sm font-semibold text-[#07234B]">Contact</h2>
            <ul className="mt-3 space-y-1 text-sm text-[#475569]">
              <li>
                <a
                  href={STORE_CONTACT.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[44px] font-medium text-[#07234B] hover:text-[#008B8B] transition-colors tabular-nums"
                >
                  <MessageCircle
                    className="w-4 h-4 text-[#15803D] shrink-0"
                    aria-hidden="true"
                  />
                  <span>WhatsApp: {STORE_CONTACT.whatsappNumberDisplay}</span>
                </a>
              </li>
              <li className="py-1 text-xs text-[#64748B] break-words">
                {STORE_CONTACT.deliveryCoverageNote}
              </li>
            </ul>
          </div>

          {/* Policies Column */}
          <div>
            <h2 className="text-sm font-semibold text-[#07234B]">Policies</h2>
            <ul className="mt-3 space-y-1 text-sm text-[#475569]">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenInfoModal('privacy')}
                  className="min-h-[44px] inline-flex items-center hover:text-[#07234B] transition-colors cursor-pointer text-left"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenInfoModal('returns')}
                  className="min-h-[44px] inline-flex items-center hover:text-[#07234B] transition-colors cursor-pointer text-left"
                >
                  Return and Refund Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenInfoModal('terms')}
                  className="min-h-[44px] inline-flex items-center hover:text-[#07234B] transition-colors cursor-pointer text-left"
                >
                  Terms and Conditions
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#E5E7EB] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#64748B]">
          <p>© {new Date().getFullYear()} EaseFinds.pk. All rights reserved.</p>
          <p>Discover More. Live Easier. · Pakistan</p>
        </div>

        <div className="mt-3 flex justify-start sm:justify-end">
          <Link
            to="/admin/login"
            className="min-h-[44px] inline-flex items-center text-[11px] text-[#94A3B8] hover:text-[#64748B] transition-colors"
          >
            Admin Panel
          </Link>
        </div>
      </div>
    </footer>
  );
}
