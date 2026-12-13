import { Droplets, Layers, Package, Sparkles, Smartphone, ThermometerSun } from 'lucide-react';

interface ProductArtSvgProps {
  artKey: string;
  className?: string;
}

/**
 * Crisp bespoke studio-vector product illustrations rendered inline with zero
 * broken external assets for catalog items that do not yet have uploaded photos.
 */
export function ProductArtSvg({ artKey, className = 'w-full h-full' }: ProductArtSvgProps) {
  const normalized = artKey.replace(/^art:/, '');
  const [slug, variant] = normalized.split(':');

  switch (slug) {
    case 'multifunction-vegetable-chopper-12-in-1':
      return (
        <svg
          viewBox="0 0 320 260"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <rect width="320" height="260" fill="#F8FAFC" />
          <ellipse cx="160" cy="214" rx="88" ry="12" fill="#07234B" fillOpacity="0.08" />
          {/* Clear catch container */}
          <rect
            x="78"
            y="108"
            width="164"
            height="92"
            rx="14"
            fill="#E0F2FE"
            stroke="#07234B"
            strokeWidth="3"
          />
          {/* Inner drain basket */}
          <rect
            x="92"
            y="122"
            width="136"
            height="64"
            rx="8"
            fill="#FFFFFF"
            fillOpacity="0.78"
            stroke="#008B8B"
            strokeWidth="2"
            strokeDasharray="6 4"
          />
          {/* Diced cubes preview */}
          <rect x="112" y="152" width="16" height="16" rx="3" fill="#F47D15" />
          <rect x="134" y="156" width="14" height="14" rx="3" fill="#16A34A" />
          <rect x="155" y="150" width="17" height="17" rx="3" fill="#F47D15" fillOpacity="0.85" />
          <rect x="178" y="155" width="15" height="15" rx="3" fill="#16A34A" fillOpacity="0.85" />
          {/* Blade top frame */}
          <rect x="74" y="92" width="172" height="20" rx="6" fill="#008B8B" />
          {/* Hinged pusher lid */}
          <path
            d={variant === 'detail' ? 'M76 92 L120 42 L238 42 L244 92 Z' : 'M78 92 L92 64 L228 64 L242 92 Z'}
            fill="#07234B"
          />
          <rect x="128" y="54" width="64" height="12" rx="6" fill="#F47D15" />
          {/* Side blade inserts */}
          <rect x="252" y="128" width="38" height="44" rx="6" fill="#FFFFFF" stroke="#07234B" strokeWidth="2.5" />
          <path d="M262 138 V162 M271 138 V162 M280 138 V162" stroke="#008B8B" strokeWidth="2.5" />
        </svg>
      );

    case 'rotating-kitchen-fridge-organizer':
      return (
        <svg
          viewBox="0 0 320 260"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <rect width="320" height="260" fill="#F8FAFC" />
          <ellipse cx="160" cy="204" rx="102" ry="18" fill="#07234B" fillOpacity="0.09" />
          {/* Spice jars sitting on tray */}
          <rect x="104" y="84" width="34" height="62" rx="6" fill="#FFFFFF" stroke="#07234B" strokeWidth="2.5" />
          <rect x="106" y="74" width="30" height="12" rx="3" fill="#008B8B" />
          <rect x="148" y="68" width="38" height="80" rx="7" fill="#FEF3C7" stroke="#07234B" strokeWidth="2.5" />
          <rect x="152" y="58" width="30" height="12" rx="3" fill="#F47D15" />
          <rect x="194" y="92" width="32" height="54" rx="6" fill="#E0F2FE" stroke="#07234B" strokeWidth="2.5" />
          <rect x="196" y="82" width="28" height="11" rx="3" fill="#07234B" />
          {/* Turntable tray rim */}
          <ellipse cx="160" cy="156" rx="104" ry="26" fill="#FFFFFF" stroke="#07234B" strokeWidth="3" />
          <path
            d="M56 156 V176 C56 190 102 202 160 202 C218 202 264 190 264 176 V156"
            fill="#E2E8F0"
            stroke="#07234B"
            strokeWidth="3"
          />
          {/* Rotation arrows */}
          <path
            d="M112 218 C132 226 188 226 208 218"
            stroke="#008B8B"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path d="M202 212 L212 218 L202 224" stroke="#008B8B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'silicone-sleeping-panda-night-lamp':
      return (
        <svg
          viewBox="0 0 320 260"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <rect width="320" height="260" fill={variant === 'detail' ? '#07234B' : '#FFFBF5'} />
          {/* Warm glow halo */}
          <circle cx="160" cy="138" r="88" fill="#FDE68A" fillOpacity={variant === 'detail' ? '0.28' : '0.45'} />
          <circle cx="160" cy="140" r="64" fill="#FDBA74" fillOpacity="0.24" />
          {/* Panda ears */}
          <circle cx="106" cy="84" r="22" fill="#07234B" />
          <circle cx="214" cy="84" r="22" fill="#07234B" />
          {/* Soft silicone body */}
          <ellipse
            cx="160"
            cy="144"
            rx="72"
            ry="62"
            fill="#FFFFFF"
            stroke="#07234B"
            strokeWidth="3"
          />
          {/* Panda eye patches */}
          <ellipse cx="132" cy="132" rx="17" ry="13" transform="rotate(-14 132 132)" fill="#07234B" />
          <ellipse cx="188" cy="132" rx="17" ry="13" transform="rotate(14 188 132)" fill="#07234B" />
          {/* Closed happy eyes */}
          <path d="M124 132 Q132 138 140 132" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
          <path d="M180 132 Q188 138 196 132" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
          {/* Cheeks + nose */}
          <circle cx="116" cy="152" r="8" fill="#F47D15" fillOpacity="0.45" />
          <circle cx="204" cy="152" r="8" fill="#F47D15" fillOpacity="0.45" />
          <ellipse cx="160" cy="146" rx="7" ry="5" fill="#07234B" />
          <path d="M153 156 Q160 162 167 156" stroke="#07234B" strokeWidth="2.5" strokeLinecap="round" />
          {/* Paws */}
          <ellipse cx="116" cy="196" rx="18" ry="10" fill="#07234B" />
          <ellipse cx="204" cy="196" rx="18" ry="10" fill="#07234B" />
        </svg>
      );

    case 'wireless-dual-clip-microphone':
      return (
        <svg
          viewBox="0 0 320 260"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <rect width="320" height="260" fill="#F8FAFC" />
          <ellipse cx="160" cy="216" rx="92" ry="12" fill="#07234B" fillOpacity="0.08" />
          {/* Mic 1 */}
          <rect x="74" y="72" width="44" height="114" rx="12" fill="#07234B" />
          <rect x="82" y="54" width="28" height="26" rx="10" fill="#334155" />
          <circle cx="96" cy="120" r="6" fill="#00A7A7" />
          <rect x="88" y="142" width="16" height="26" rx="4" fill="#F47D15" />
          {/* Mic 2 */}
          <rect x="138" y="72" width="44" height="114" rx="12" fill="#07234B" />
          <rect x="146" y="54" width="28" height="26" rx="10" fill="#334155" />
          <circle cx="160" cy="120" r="6" fill="#00A7A7" />
          <rect x="152" y="142" width="16" height="26" rx="4" fill="#F47D15" />
          {/* Plug & Play Receiver */}
          <rect x="208" y="106" width="46" height="62" rx="10" fill="#008B8B" />
          <rect x="220" y="84" width="22" height="22" rx="4" fill="#94A3B8" stroke="#07234B" strokeWidth="2" />
          <circle cx="231" cy="136" r="5" fill="#FFFFFF" />
          {/* Sound waves */}
          <path d="M96 40 C120 26 136 26 160 40" stroke="#008B8B" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case 'magnetic-360-foldable-phone-holder':
      return (
        <svg
          viewBox="0 0 320 260"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <rect width="320" height="260" fill="#F8FAFC" />
          <ellipse cx="160" cy="208" rx="84" ry="14" fill="#07234B" fillOpacity="0.09" />
          {/* Suction Alloy Base */}
          <ellipse cx="160" cy="186" rx="58" ry="18" fill="#07234B" />
          <ellipse cx="160" cy="180" rx="52" ry="14" fill="#1E293B" stroke="#008B8B" strokeWidth="2.5" />
          {/* Foldable Alloy Arm */}
          <path d="M150 176 L132 126 L168 92" stroke="#475569" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="132" cy="126" r="9" fill="#F47D15" />
          {/* Magnetic Ring Head */}
          <circle cx="176" cy="96" r="46" fill="#07234B" stroke="#008B8B" strokeWidth="4" />
          <circle cx="176" cy="96" r="30" stroke="#FFFFFF" strokeWidth="5" strokeDasharray="12 8" />
          <circle cx="176" cy="96" r="10" fill="#F47D15" />
        </svg>
      );

    case 'thermal-knee-support-massage-brace':
      return (
        <svg
          viewBox="0 0 320 260"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <rect width="320" height="260" fill="#F8FAFC" />
          {/* Warmth aura */}
          <circle cx="160" cy="128" r="76" fill="#F47D15" fillOpacity="0.14" />
          {/* Wrap strap wings */}
          <path d="M56 102 H264 C272 102 276 112 272 124 L256 164 C252 172 244 176 234 176 H86 C76 176 68 172 64 164 L48 124 C44 112 48 102 56 102 Z" fill="#07234B" />
          {/* Contoured knee pad */}
          <rect x="106" y="74" width="108" height="122" rx="28" fill="#1E293B" stroke="#008B8B" strokeWidth="3.5" />
          {/* LED Touch Controller */}
          <rect x="128" y="96" width="64" height="44" rx="10" fill="#07234B" stroke="#F47D15" strokeWidth="2.5" />
          <circle cx="146" cy="118" r="7" fill="#F47D15" />
          <circle cx="174" cy="118" r="7" fill="#00A7A7" />
          {/* Heat wave indicator lines */}
          <path d="M138 158 Q144 150 150 158 T162 158 T174 158 T186 158" stroke="#F47D15" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case 'ergonomic-back-posture-corrector':
      return (
        <svg
          viewBox="0 0 320 260"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <rect width="320" height="260" fill="#F8FAFC" />
          {/* Figure-8 Ergonomic Posture Straps */}
          <path
            d="M116 66 C86 66 76 102 96 132 L160 158 L224 132 C244 102 234 66 204 66 C182 66 170 88 160 110 C150 88 138 66 116 66 Z"
            stroke="#07234B"
            strokeWidth="16"
            strokeLinejoin="round"
            fill="none"
          />
          {/* Spine support plate */}
          <rect x="136" y="88" width="48" height="106" rx="14" fill="#008B8B" stroke="#07234B" strokeWidth="3" />
          {/* Waist support belt */}
          <rect x="86" y="172" width="148" height="26" rx="10" fill="#07234B" />
          <rect x="144" y="176" width="32" height="18" rx="4" fill="#F47D15" />
        </svg>
      );

    case 'electric-foot-callus-care-kit':
      return (
        <svg
          viewBox="0 0 320 260"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <rect width="320" height="260" fill="#F8FAFC" />
          <ellipse cx="152" cy="212" rx="76" ry="12" fill="#07234B" fillOpacity="0.08" />
          {/* Ergonomic handle */}
          <path
            d="M118 82 C118 66 132 54 152 54 C172 54 186 66 186 82 L176 188 C174 202 164 210 152 210 C140 210 130 202 128 188 Z"
            fill="#FFFFFF"
            stroke="#07234B"
            strokeWidth="3.5"
          />
          {/* Quartz roller head */}
          <rect x="122" y="42" width="60" height="28" rx="12" fill="#008B8B" stroke="#07234B" strokeWidth="2.5" />
          {/* Power slider */}
          <rect x="142" y="114" width="20" height="44" rx="10" fill="#07234B" />
          <circle cx="152" cy="126" r="6" fill="#F47D15" />
          {/* Extra quartz rollers */}
          <rect x="218" y="116" width="38" height="20" rx="8" fill="#E2E8F0" stroke="#07234B" strokeWidth="2" />
          <rect x="218" y="146" width="38" height="20" rx="8" fill="#CBD5E1" stroke="#07234B" strokeWidth="2" />
          <rect x="218" y="176" width="38" height="20" rx="8" fill="#00A7A7" stroke="#07234B" strokeWidth="2" />
        </svg>
      );

    default:
      return (
        <div className={`w-full h-full flex flex-col items-center justify-center bg-[#F8FAFC] text-[#008B8B] ${className}`}>
          {slug.includes('water') ? (
            <Droplets className="w-12 h-12" aria-hidden="true" />
          ) : slug.includes('tech') || slug.includes('mic') || slug.includes('phone') ? (
            <Smartphone className="w-12 h-12" aria-hidden="true" />
          ) : slug.includes('knee') || slug.includes('posture') ? (
            <ThermometerSun className="w-12 h-12" aria-hidden="true" />
          ) : slug.includes('chopper') || slug.includes('organizer') ? (
            <Layers className="w-12 h-12" aria-hidden="true" />
          ) : (
            <Package className="w-12 h-12" aria-hidden="true" />
          )}
          <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
            <Sparkles className="w-3 h-3 text-[#F47D15]" aria-hidden="true" />
            EaseFinds.pk
          </span>
        </div>
      );
  }
}
