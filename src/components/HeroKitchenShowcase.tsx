import { Link } from 'react-router-dom';
import { ProductMediaImage } from './ProductMediaImage';

export function HeroKitchenShowcase() {
  return (
    <div
      aria-label="Everyday Kitchen and Home Finds product pedestal showcase"
      className="relative w-full max-w-[460px] mx-auto rounded-xl bg-gradient-to-br from-white via-[#F8FAFC] to-[#ECFEFF] border border-white/60 p-4 sm:p-5 shadow-xl overflow-hidden text-[#07234B]"
    >
      {/* Subtle Architectural Backdrop Accents (Navy / Teal / Orange) */}
      <div
        aria-hidden="true"
        className="absolute -top-10 -right-10 w-36 h-36 rounded-full bg-[#00A7A7]/12 blur-2xl pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-8 -left-8 w-32 h-32 rounded-full bg-[#F47D15]/12 blur-2xl pointer-events-none"
      />

      {/* Top Showcase Strip */}
      <div className="relative z-10 flex items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
        <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#008B8B]">
          Everyday Convenience
        </span>
        <span className="px-2 py-0.5 rounded bg-[#F47D15] text-white text-[10px] font-bold tracking-tight tabular-nums">
          FREE COD PAKISTAN
        </span>
      </div>

      {/* Pedestal Product Stage */}
      <div className="relative z-10 mt-3 grid grid-cols-12 gap-2.5 sm:gap-3 items-end">
        {/* Left Pedestal: Panda Lamp Box & Glow */}
        <Link
          to="/product/silicone-sleeping-panda-night-lamp"
          className="col-span-4 group flex flex-col items-center text-center focus-visible:outline-2 focus-visible:outline-[#07234B] rounded-lg"
        >
          <div className="w-full aspect-square rounded-lg bg-white border border-[#E2E8F0] p-1.5 shadow-2xs group-hover:border-[#008B8B] transition-colors flex items-center justify-center overflow-hidden">
            <ProductMediaImage
              src="/assets/aistudio/S1f16297636704ae89c7a80b07b9b85aeT_bea724d0.jpg"
              alt="Panda Silicone Night Lamp"
              slug="silicone-sleeping-panda-night-lamp"
              className="w-full h-full object-cover rounded group-hover:scale-105 transition-transform duration-200"
            />
          </div>
          <div className="w-[92%] h-2 rounded-b-md bg-gradient-to-b from-[#E2E8F0] to-[#CBD5E1]" />
          <span className="mt-1.5 text-[11px] font-semibold text-[#07234B] leading-tight line-clamp-1">
            Panda Lamp
          </span>
          <span className="text-[10px] font-bold text-[#008B8B] tabular-nums">
            Rs. 1,850
          </span>
        </Link>

        {/* Center Hero Pedestal: Automatic Water Dispenser Pump */}
        <Link
          to="/product/automatic-water-dispenser-pump"
          className="col-span-4 group flex flex-col items-center text-center -mt-2 focus-visible:outline-2 focus-visible:outline-[#07234B] rounded-lg"
        >
          <div className="relative w-full aspect-[4/4.3] rounded-lg bg-white border-2 border-[#008B8B]/40 p-1.5 shadow-md group-hover:border-[#F47D15] transition-colors flex items-center justify-center">
            <span className="absolute -top-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-[#07234B] text-white text-[9px] font-bold uppercase tracking-wider whitespace-nowrap">
              #1 Bestseller
            </span>
            <ProductMediaImage
              src="/assets/aistudio/1_cf8410bc.jpg"
              alt="Automatic Water Dispenser Pump"
              slug="automatic-water-dispenser-pump"
              className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
            />
          </div>
          <div className="w-[94%] h-2.5 rounded-b-md bg-gradient-to-b from-[#008B8B]/30 to-[#07234B]/20" />
          <span className="mt-1.5 text-[11px] font-bold text-[#07234B] leading-tight line-clamp-1">
            Water Pump
          </span>
          <span className="text-[10px] font-bold text-[#F47D15] tabular-nums">
            Rs. 1,500
          </span>
        </Link>

        {/* Right Pedestal: Water Pump 2-Pc Bundle / Accessories */}
        <Link
          to="/product/silicone-sleeping-panda-night-lamp"
          className="col-span-4 group flex flex-col items-center text-center focus-visible:outline-2 focus-visible:outline-[#07234B] rounded-lg"
        >
          <div className="w-full aspect-square rounded-lg bg-white border border-[#E2E8F0] p-1.5 shadow-2xs group-hover:border-[#008B8B] transition-colors flex items-center justify-center overflow-hidden">
            <ProductMediaImage
              src="/assets/aistudio/S3480aae2a5b5476db078b0e496784a78O.jpg_720x720q80_44f4463f.jpg"
              alt="Panda Lamp Gift Box & Pair Deal"
              slug="silicone-sleeping-panda-night-lamp"
              className="w-full h-full object-cover rounded group-hover:scale-105 transition-transform duration-200"
            />
          </div>
          <div className="w-[92%] h-2 rounded-b-md bg-gradient-to-b from-[#E2E8F0] to-[#CBD5E1]" />
          <span className="mt-1.5 text-[11px] font-semibold text-[#07234B] leading-tight line-clamp-1">
            2-Pc Lamp Deal
          </span>
          <span className="text-[10px] font-bold text-[#008B8B] tabular-nums">
            Rs. 3,450
          </span>
        </Link>
      </div>

      {/* Bottom Quick Product Links Strip */}
      <div className="relative z-10 mt-3 pt-2.5 border-t border-[#E2E8F0] grid grid-cols-2 gap-2 text-center">
        <Link
          to="/product/automatic-water-dispenser-pump"
          className="rounded bg-white/85 hover:bg-white border border-[#E2E8F0] px-2 py-1.5 text-[11px] font-semibold text-[#07234B] truncate transition-colors"
        >
          Water Pump · Rs. 1,500
        </Link>
        <Link
          to="/product/silicone-sleeping-panda-night-lamp"
          className="rounded bg-white/85 hover:bg-white border border-[#E2E8F0] px-2 py-1.5 text-[11px] font-semibold text-[#07234B] truncate transition-colors"
        >
          Panda Lamp · Rs. 1,850
        </Link>
      </div>
    </div>
  );
}
