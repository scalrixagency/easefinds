import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import type { ProductFaqItem } from '../types/store';

interface FaqAccordionProps {
  faqs: ProductFaqItem[];
}

export function FaqAccordion({ faqs }: FaqAccordionProps) {
  const [openId, setOpenId] = useState<string | null>(faqs[0]?.id ?? null);

  const toggleFaq = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <section
      id="faqs"
      aria-label="Frequently Asked Questions"
      className="w-full py-10 sm:py-12 border-t border-[#E5E7EB]"
    >
      <h2 className="text-xl sm:text-2xl font-semibold text-[#07234B] tracking-tight">
        Frequently Asked Questions
      </h2>

      <div className="mt-5 w-full divide-y divide-[#E5E7EB] border-t border-b border-[#E5E7EB]">
        {faqs.map((faq) => {
          const isOpen = openId === faq.id;

          return (
            <div key={faq.id}>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`faq-panel-${faq.id}`}
                onClick={() => toggleFaq(faq.id)}
                className="w-full py-4 flex items-center justify-between gap-4 text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#07234B]"
              >
                <span className="text-[15px] font-medium text-[#07234B] group-hover:text-[#008B8B] transition-colors duration-150">
                  {faq.question}
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform duration-150 ${
                    isOpen ? 'rotate-180 text-[#07234B]' : ''
                  }`}
                />
              </button>

              {isOpen && (
                <div
                  id={`faq-panel-${faq.id}`}
                  className="pb-4 pr-6 text-sm text-[#475569] leading-relaxed max-w-[75ch]"
                >
                  {faq.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
