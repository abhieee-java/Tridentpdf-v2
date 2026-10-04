import React from 'react';

interface EmptySearchIllustrationProps {
  className?: string;
  query?: string;
  title?: string;
  description?: React.ReactNode;
  onClear?: () => void;
  onSelectSuggestion?: (suggestion: string) => void;
}

const COMMON_SUGGESTIONS = [
  { label: 'Split Pages', query: 'split' },
  { label: 'Merge PDFs', query: 'merge' },
  { label: 'Compress Size', query: 'compress' },
  { label: 'Sign Document', query: 'sign' },
  { label: 'OCR Text', query: 'ocr' },
  { label: 'Convert to PDF', query: 'convert' },
  { label: 'Watermark', query: 'watermark' },
  { label: 'Redact Text', query: 'redact' },
];

export const EmptySearchIllustration: React.FC<EmptySearchIllustrationProps> = ({
  className = '',
  query = '',
  title = 'No Matching Results Found',
  description,
  onClear,
  onSelectSuggestion,
}) => {
  return (
    <div className={`relative flex flex-col items-center justify-center p-4 sm:p-8 text-center select-none ${className}`}>
      {/* Background Radial Glow */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="w-56 h-56 sm:w-72 sm:h-72 rounded-full bg-gradient-to-tr from-blue-500/10 via-purple-500/10 to-cyan-500/10 blur-3xl opacity-70" />
      </div>

      {/* Editorial Motion Illustration Vector - Theme Adaptive */}
      <div className="relative w-36 h-36 sm:w-48 sm:h-48 mb-3 flex items-center justify-center">
        <svg
          viewBox="0 0 240 240"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full drop-shadow-md overflow-visible"
        >
          <defs>
            {/* Outer Glow Filter */}
            <filter id="softGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="8" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>

            {/* Glass Lens Gradient */}
            <linearGradient id="lensGlass" x1="50" y1="40" x2="160" y2="160" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.4" />
              <stop offset="35%" stopColor="#818cf8" stopOpacity="0.2" />
              <stop offset="70%" stopColor="#c084fc" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.1" />
            </linearGradient>

            {/* Lens Rim Gradient */}
            <linearGradient id="lensRim" x1="40" y1="35" x2="165" y2="165" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="50%" stopColor="#a855f7" />
              <stop offset="100%" stopColor="#06b6d4" />
            </linearGradient>

            {/* Document 1 Gradient - Neutral Adaptive */}
            <linearGradient id="doc1Grad" x1="60" y1="50" x2="150" y2="170" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#64748b" stopOpacity="0.15" />
            </linearGradient>

            {/* Document 2 Gradient */}
            <linearGradient id="doc2Grad" x1="90" y1="40" x2="180" y2="160" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#818cf8" stopOpacity="0.1" />
            </linearGradient>

            {/* Handle Metallic Gradient */}
            <linearGradient id="handleGrad" x1="140" y1="140" x2="195" y2="195" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#64748b" />
              <stop offset="50%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
          </defs>

          {/* Ambient Platform Base Ring */}
          <ellipse cx="120" cy="180" rx="65" ry="14" fill="#94a3b8" opacity="0.15" />

          {/* Background Floating PDF Sheet (Tilted Left) */}
          <g className="transform-gpu transition-transform duration-700 ease-out" style={{ transformOrigin: '90px 115px' }}>
            <path
              d="M60 70 C60 66, 63 63, 67 63 L110 63 L130 83 L130 152 C130 156, 127 159, 123 159 L67 159 C63 159, 60 156, 60 152 Z"
              fill="url(#doc1Grad)"
              stroke="#6366f1"
              strokeWidth="1.5"
              strokeDasharray="4 2"
              opacity="0.8"
              transform="rotate(-12 95 111)"
            />
            {/* Sheet Accent Lines */}
            <line x1="75" y1="95" x2="115" y2="87" stroke="#6366f1" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
            <line x1="78" y1="110" x2="110" y2="103" stroke="#6366f1" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
            <line x1="81" y1="125" x2="105" y2="120" stroke="#6366f1" strokeWidth="2" strokeLinecap="round" opacity="0.3" />
          </g>

          {/* Foreground Floating PDF Sheet (Tilted Right) */}
          <g className="transform-gpu transition-transform duration-700 ease-out" style={{ transformOrigin: '140px 115px' }}>
            <path
              d="M105 55 C105 51, 108 48, 112 48 L155 48 L175 68 L175 142 C175 146, 172 149, 168 149 L112 149 C108 149, 105 146, 105 142 Z"
              fill="url(#doc2Grad)"
              stroke="#38bdf8"
              strokeWidth="1.5"
              strokeOpacity="0.6"
              transform="rotate(9 140 98)"
            />
            {/* Folded Corner Dog-Ear */}
            <path
              d="M155 48 L155 68 L175 68 Z"
              fill="#38bdf8"
              fillOpacity="0.25"
              stroke="#38bdf8"
              strokeWidth="1"
              strokeOpacity="0.6"
              transform="rotate(9 140 98)"
            />
            {/* Skeleton Content Bars on Foreground Sheet */}
            <rect x="122" y="75" width="34" height="4" rx="2" fill="#38bdf8" fillOpacity="0.45" transform="rotate(9 140 98)" />
            <rect x="122" y="85" width="42" height="3" rx="1.5" fill="#94a3b8" fillOpacity="0.4" transform="rotate(9 140 98)" />
            <rect x="122" y="94" width="38" height="3" rx="1.5" fill="#94a3b8" fillOpacity="0.35" transform="rotate(9 140 98)" />
            <rect x="122" y="103" width="28" height="3" rx="1.5" fill="#94a3b8" fillOpacity="0.3" transform="rotate(9 140 98)" />
          </g>

          {/* Floating Prismatic Glass Magnifying Glass */}
          <g className="animate-pulse" style={{ animationDuration: '4s' }}>
            {/* Metallic Handle */}
            <path
              d="M148 142 L188 182 C192 186, 192 192, 188 196 C184 200, 178 200, 174 196 L134 156 Z"
              fill="url(#handleGrad)"
              stroke="#475569"
              strokeWidth="1.5"
            />
            {/* Grip Ribs */}
            <line x1="165" y1="169" x2="173" y2="161" stroke="#e2e8f0" strokeWidth="1.5" strokeOpacity="0.6" />
            <line x1="172" y1="176" x2="180" y2="168" stroke="#e2e8f0" strokeWidth="1.5" strokeOpacity="0.6" />

            {/* Glowing Outer Rim Aura */}
            <circle cx="106" cy="100" r="45" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.3" filter="url(#softGlow)" />

            {/* Solid Lens Rim */}
            <circle cx="106" cy="100" r="42" fill="none" stroke="url(#lensRim)" strokeWidth="4.5" />

            {/* Glass Interior Surface */}
            <circle cx="106" cy="100" r="40" fill="url(#lensGlass)" />

            {/* Prismatic Specular Curved Reflection */}
            <path
              d="M80 75 C94 63, 118 63, 132 75 C134 77, 133 80, 130 79 C118 70, 94 70, 82 79 C79 81, 78 77, 80 75 Z"
              fill="#ffffff"
              opacity="0.85"
            />

            {/* Secondary Bottom Reflection Curve */}
            <path
              d="M88 123 C100 131, 116 130, 126 122 C128 120, 130 122, 128 124 C116 134, 98 134, 86 125 C84 123, 86 121, 88 123 Z"
              fill="#38bdf8"
              opacity="0.6"
            />

            {/* Empty Reticle Crosshair Inside Lens */}
            <line x1="106" y1="91" x2="106" y2="109" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.8" />
            <line x1="97" y1="100" x2="115" y2="100" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.8" />
            <circle cx="106" cy="100" r="7" stroke="#3b82f6" strokeWidth="1.2" strokeOpacity="0.7" strokeDasharray="2 2" fill="none" />
          </g>

          {/* Floating Constellation Particles & Star Gleams */}
          <g>
            <path d="M165 42 L167 47 L172 49 L167 51 L165 56 L163 51 L158 49 L163 47 Z" fill="#38bdf8" opacity="0.9" />
            <path d="M48 95 L49.5 98.5 L53 100 L49.5 101.5 L48 105 L46.5 101.5 L43 100 L46.5 98.5 Z" fill="#c084fc" opacity="0.85" />
            <circle cx="58" cy="140" r="2.5" fill="#38bdf8" opacity="0.6" />
            <circle cx="178" cy="120" r="3" fill="#a855f7" opacity="0.5" />
            <circle cx="78" cy="46" r="2" fill="#818cf8" opacity="0.7" />
          </g>
        </svg>
      </div>

      {/* Typography Hierarchy */}
      <div className="max-w-md mx-auto space-y-2 relative z-10">
        <h3 className="text-base sm:text-lg font-extrabold text-[#1F1F24] dark:text-white tracking-tight">
          {title}
        </h3>

        <div className="text-xs sm:text-sm text-[#6B6B76] dark:text-zinc-400 leading-relaxed">
          {description || (
            query ? (
              <>
                No PDF tools, formats, or actions found matching <span className="text-blue-600 dark:text-cyan-300 font-semibold">&ldquo;{query}&rdquo;</span>.
              </>
            ) : (
              'No items matched your current filter criteria. Try adjusting keywords or explore all available PDF tools.'
            )
          )}
        </div>

        {/* Quick Suggestion Chips */}
        {onSelectSuggestion && (
          <div className="pt-2">
            <div className="text-[11px] font-bold text-[#8A8A95] dark:text-zinc-500 uppercase tracking-wider mb-2">
              Popular searches
            </div>
            <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-sm mx-auto">
              {COMMON_SUGGESTIONS.map((sug) => (
                <button
                  key={sug.query}
                  type="button"
                  onClick={() => onSelectSuggestion(sug.query)}
                  className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-600 dark:bg-zinc-800/80 dark:hover:bg-zinc-700 dark:text-zinc-300 dark:hover:text-white border border-slate-200/80 dark:border-zinc-700/80 transition-all cursor-pointer active:scale-95 shadow-2xs"
                >
                  {sug.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {onClear && (
          <div className="pt-2">
            <button
              type="button"
              onClick={onClear}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-blue-700 dark:text-cyan-300 bg-blue-50 dark:bg-cyan-950/80 hover:bg-blue-100 dark:hover:bg-cyan-900 border border-blue-200 dark:border-cyan-800/80 rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
            >
              <span>Clear Filter & Show All Tools</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

