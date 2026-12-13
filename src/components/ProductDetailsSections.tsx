import {
  BatteryCharging,
  Cable,
  CheckCircle2,
  Droplet,
  Hand,
  Home,
  Minimize2,
  PlugZap,
  Power,
  Sparkles,
} from 'lucide-react';
import {
  COMPATIBILITY_INFO,
  HOW_TO_USE_STEPS,
  KEY_FEATURES,
  PRODUCT_DESCRIPTION,
  PRODUCT_SPECIFICATIONS,
  WHATS_IN_THE_BOX,
} from '../data/product';
import type {
  BoxContentItem,
  HowToUseStep,
  KeyFeatureItem,
  ProductSpecification,
} from '../types/store';

interface ProductDetailsSectionsProps {
  isWaterDispenser?: boolean;
  descriptionParagraphs?: string[];
  features?: string[];
  specifications?: ProductSpecification[];
  boxContents?: BoxContentItem[];
  howToUseSteps?: HowToUseStep[];
  compatibility?: {
    heading?: string;
    description?: string;
    note?: string;
  };
}

function FeatureIcon({
  index,
  isWaterDispenser,
}: {
  index: number;
  isWaterDispenser: boolean;
}) {
  const icons: KeyFeatureItem['icon'][] = [
    'touch',
    'battery',
    'usb',
    'bottle19',
    'bottle11',
    'compact',
    'everyday',
  ];
  const icon = icons[index % icons.length];
  const cls = 'w-4 h-4 text-[#008B8B] shrink-0';
  switch (icon) {
    case 'touch':
      return <Hand className={cls} aria-hidden="true" />;
    case 'battery':
      return <BatteryCharging className={cls} aria-hidden="true" />;
    case 'usb':
      return <PlugZap className={cls} aria-hidden="true" />;
    case 'bottle19':
      return isWaterDispenser ? (
        <Droplet className={cls} aria-hidden="true" />
      ) : (
        <Sparkles className={cls} aria-hidden="true" />
      );
    case 'bottle11':
      return <CheckCircle2 className={cls} aria-hidden="true" />;
    case 'compact':
      return <Minimize2 className={cls} aria-hidden="true" />;
    case 'everyday':
      return <Home className={cls} aria-hidden="true" />;
  }
}

function BoxItemIcon({ icon }: { icon: BoxContentItem['icon'] }) {
  const cls = 'w-4 h-4 text-[#07234B] shrink-0';
  switch (icon) {
    case 'pump':
      return <Power className={cls} aria-hidden="true" />;
    case 'pipe':
      return <Droplet className={cls} aria-hidden="true" />;
    case 'cable':
      return <Cable className={cls} aria-hidden="true" />;
    case 'spout':
      return <Minimize2 className={cls} aria-hidden="true" />;
  }
}

export function ProductDetailsSections({
  isWaterDispenser = false,
  descriptionParagraphs,
  features,
  specifications,
  boxContents,
  howToUseSteps,
  compatibility,
}: ProductDetailsSectionsProps) {
  const paragraphs =
    descriptionParagraphs && descriptionParagraphs.length > 0
      ? descriptionParagraphs
      : PRODUCT_DESCRIPTION.paragraphs;

  const featureLabels =
    features && features.length > 0
      ? features
      : KEY_FEATURES.map((f) => f.label);

  const specs =
    specifications && specifications.length > 0
      ? specifications
      : PRODUCT_SPECIFICATIONS;

  const boxItems =
    boxContents && boxContents.length > 0 ? boxContents : WHATS_IN_THE_BOX;

  const steps =
    howToUseSteps && howToUseSteps.length > 0 ? howToUseSteps : HOW_TO_USE_STEPS;

  const compatHeading =
    compatibility?.heading || (isWaterDispenser ? COMPATIBILITY_INFO.heading : 'Compatibility & Care');
  const compatDescription =
    compatibility?.description ||
    (isWaterDispenser
      ? COMPATIBILITY_INFO.description
      : 'Designed for reliable everyday home use across Pakistan.');
  const compatNote =
    compatibility?.note || (isWaterDispenser ? COMPATIBILITY_INFO.note : undefined);

  return (
    <div className="flex flex-col divide-y divide-[#E5E7EB] border-t border-[#E5E7EB]">
      {/* SECTION 1 — Product Description */}
      <section aria-label="Product Description" className="w-full py-10 sm:py-12">
        <h2 className="text-xl sm:text-2xl font-semibold text-[#07234B] tracking-tight">
          {PRODUCT_DESCRIPTION.heading}
        </h2>
        <div className="mt-4 space-y-3.5 text-[15px] sm:text-base text-[#475569] leading-relaxed max-w-[75ch]">
          {paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>
      </section>

      {/* SECTION 2 — Key Features */}
      {featureLabels.length > 0 && (
        <section aria-label="Key Features" className="w-full py-10 sm:py-12">
          <h2 className="text-xl sm:text-2xl font-semibold text-[#07234B] tracking-tight">
            Key Features
          </h2>
          <ul className="mt-5 flex flex-col space-y-3.5 min-w-0">
            {featureLabels.map((label, idx) => (
              <li
                key={`${label}-${idx}`}
                className="flex items-start gap-3 text-[15px] text-[#334155] min-w-0"
              >
                <span className="mt-1 shrink-0">
                  <FeatureIcon index={idx} isWaterDispenser={isWaterDispenser} />
                </span>
                <span className="min-w-0 break-words">{label}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* SECTION 3 — Product Specifications */}
      {specs.length > 0 && (
        <section aria-label="Product Specifications" className="w-full py-10 sm:py-12">
          <h2 className="text-xl sm:text-2xl font-semibold text-[#07234B] tracking-tight">
            Product Specifications
          </h2>
          <div className="mt-5 w-full overflow-x-hidden">
            <table className="w-full table-fixed text-sm sm:text-[15px] text-left border-collapse border-t border-b border-[#E5E7EB]">
              <tbody className="divide-y divide-[#E5E7EB]">
                {specs.map((spec) => (
                  <tr key={spec.label}>
                    <th
                      scope="row"
                      className="py-3.5 pr-4 sm:pr-6 font-medium text-[#64748B] w-[44%] sm:w-[32%] break-words align-top"
                    >
                      {spec.label}
                    </th>
                    <td className="py-3.5 pl-2 sm:pl-4 font-medium text-[#07234B] tabular-nums break-words align-top">
                      {spec.value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* SECTION 4 — What's in the Box? */}
      {boxItems.length > 0 && (
        <section aria-label="What's in the Box" className="w-full py-10 sm:py-12">
          <h2 className="text-xl sm:text-2xl font-semibold text-[#07234B] tracking-tight">
            What&apos;s in the Box?
          </h2>
          <ul className="mt-5 flex flex-col space-y-3.5 min-w-0">
            {boxItems.map((item) => (
              <li
                key={item.id}
                className="flex items-start gap-3.5 text-[15px] text-[#07234B] min-w-0"
              >
                <span className="w-8 h-8 rounded bg-[#F5F6F8] flex items-center justify-center shrink-0">
                  <BoxItemIcon icon={item.icon || 'pump'} />
                </span>
                <span className="min-w-0 break-words pt-1">
                  {item.name}{' '}
                  <span className="text-[#64748B]">— {item.quantityLabel}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* SECTION 5 — How to Use */}
      {steps.length > 0 && (
        <section aria-label="How to Use" className="w-full py-10 sm:py-12">
          <h2 className="text-xl sm:text-2xl font-semibold text-[#07234B] tracking-tight">
            How to Use
          </h2>
          <ol className="mt-6 flex flex-col space-y-6">
            {steps.map((step, index) => (
              <li key={step.stepNumber} className="flex items-start gap-4">
                <span className="w-7 h-7 rounded-full bg-[#F5F6F8] text-xs font-semibold text-[#008B8B] flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  {index + 1}
                </span>
                <div>
                  <h3 className="text-[15px] font-semibold text-[#07234B]">
                    {step.stepNumber}: {step.title}
                  </h3>
                  <p className="mt-1 text-sm sm:text-[15px] text-[#475569] leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* SECTION 6 — Compatibility / Usage Information */}
      <section
        aria-label="Compatibility Information"
        className="w-full py-10 sm:py-12"
      >
        <h2 className="text-xl sm:text-2xl font-semibold text-[#07234B] tracking-tight">
          {compatHeading}
        </h2>
        <p className="mt-4 text-[15px] text-[#475569] leading-relaxed max-w-[75ch]">
          {compatDescription}
        </p>
        {isWaterDispenser && (
          <ul className="mt-4 list-disc pl-5 space-y-2 text-[15px] text-[#475569] leading-relaxed max-w-[75ch]">
            <li>Designed for compatible large water bottles.</li>
            <li>Main compatibility: 19L water bottles.</li>
            <li>
              Suitable 11L and 15L bottle necks may also fit depending on neck size. Please
              check your bottle neck compatibility before ordering.
            </li>
          </ul>
        )}
        {compatNote && !isWaterDispenser && (
          <p className="mt-3 text-sm text-[#64748B] max-w-[75ch]">{compatNote}</p>
        )}
      </section>
    </div>
  );
}
