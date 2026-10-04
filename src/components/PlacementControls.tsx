import React from 'react';
import {
  Zap,
  Sliders,
  Move,
  Calendar,
  Layers,
  RotateCw,
  CheckCircle,
  Eye,
  CornerDownRight,
  CornerDownLeft,
  CornerUpRight,
  CornerUpLeft,
  AlignCenter,
  Target,
  Lock,
  Sparkles
} from 'lucide-react';
import { SignaturePlacement, PresetPosition, TargetPagesOption } from '../types';

interface PlacementControlsProps {
  placement: SignaturePlacement;
  onPlacementChange: (p: SignaturePlacement) => void;
  totalPages: number;
  onApplySingleTap: () => void;
  isApplied: boolean;
  stampedCount: number;
  activePageIndex: number;
}

const PRESET_OPTIONS: {
  id: PresetPosition;
  label: string;
  subLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'bottom-right',
    label: 'Bottom-Right',
    subLabel: 'Outer Margin (Default)',
    icon: CornerDownRight,
  },
  {
    id: 'bottom-left',
    label: 'Bottom-Left',
    subLabel: 'Outer Margin',
    icon: CornerDownLeft,
  },
  {
    id: 'bottom-center',
    label: 'Bottom-Center',
    subLabel: 'Footer Margin',
    icon: AlignCenter,
  },
  {
    id: 'top-right',
    label: 'Top-Right',
    subLabel: 'Header Outer',
    icon: CornerUpRight,
  },
  {
    id: 'top-left',
    label: 'Top-Left',
    subLabel: 'Header Outer',
    icon: CornerUpLeft,
  },
  {
    id: 'custom',
    label: 'Custom Spot',
    subLabel: 'Selected on Page',
    icon: Target,
  },
];

export const PlacementControls: React.FC<PlacementControlsProps> = ({
  placement,
  onPlacementChange,
  totalPages,
  onApplySingleTap,
  isApplied,
  stampedCount,
  activePageIndex,
}) => {
  const handlePresetSelect = (id: PresetPosition) => {
    onPlacementChange({
      ...placement,
      presetPosition: id,
    });
  };

  const handleTargetPagesChange = (target: TargetPagesOption) => {
    onPlacementChange({
      ...placement,
      targetPages: target,
    });
  };

  return (
    <div className="bg-[#111118] rounded-2xl border border-zinc-800 shadow-xl overflow-hidden">
      {/* Header */}
      <div className="p-3.5 xs:p-4 sm:p-5 border-b border-zinc-800/80">
        <div className="flex flex-col xs:flex-row xs:items-center justify-between gap-2.5">
          <div>
            <h2 className="text-sm xs:text-base font-bold text-white tracking-tight flex items-center gap-2">
              <Sliders className="w-4 h-4 text-blue-400" />
              2. Position & Synchronization
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Positions signature identically across all {totalPages} document pages
            </p>
          </div>

          <span className="self-start xs:self-auto text-xs font-semibold px-2.5 py-1 rounded-full bg-zinc-900 text-zinc-300 border border-zinc-800 shrink-0">
            {totalPages} {totalPages === 1 ? 'Page' : 'Pages'} Total
          </span>
        </div>
      </div>

      <div className="p-3.5 xs:p-4 sm:p-5 space-y-4 xs:space-y-5">
        {/* Exact Location Synchronization Status Banner */}
        <div className="p-3 bg-blue-950/30 border border-blue-800/60 rounded-xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
              <Lock className="w-3.5 h-3.5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-zinc-100">
                  Exact Page Location Synchronized
                </span>
                <span className="px-1.5 py-0.2 bg-emerald-950/80 text-emerald-300 text-[10px] font-bold rounded-sm border border-emerald-700/50">
                  ACTIVE
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Placement selected on Page {activePageIndex + 1} will stamp in the exact same spot on every page (X: {placement.xPercent}%, Y: {placement.yPercent}%)
              </p>
            </div>
          </div>
        </div>

        {/* MARGIN PLACEMENT OPTIONS */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
            Margin Placement Options
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 xs:gap-2">
            {PRESET_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const isSelected = placement.presetPosition === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handlePresetSelect(opt.id)}
                  className={`flex flex-col items-start p-2 xs:p-2.5 rounded-xl border text-left transition-all duration-150 active:scale-95 cursor-pointer ${
                    isSelected
                      ? 'border-blue-500 bg-blue-950/50 shadow-xs ring-1 ring-blue-500 text-blue-100'
                      : 'border-zinc-800 hover:border-zinc-700 bg-zinc-900 text-zinc-300'
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <Icon
                      className={`w-4 h-4 ${
                        isSelected ? 'text-blue-400' : 'text-zinc-500'
                      }`}
                    />
                    <span className="text-xs font-bold leading-none">
                      {opt.label}
                    </span>
                  </div>
                  <span className="text-[10px] text-zinc-500 leading-tight">
                    {opt.subLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* SLIDERS: Scale & Outer Margin Padding */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#0d0d12] p-3.5 rounded-xl border border-zinc-800">
          {/* Signature Size */}
          <div>
            <div className="flex justify-between items-center text-xs text-zinc-300 font-medium mb-1.5">
              <span>Signature Size</span>
              <span className="font-mono text-blue-400 font-semibold">
                {placement.scalePercent}%
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={50}
              value={placement.scalePercent}
              onChange={(e) =>
                onPlacementChange({
                  ...placement,
                  scalePercent: Number(e.target.value),
                })
              }
              className="w-full accent-blue-500 h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-zinc-500 mt-1">
              <span>Subtle (10%)</span>
              <span>Medium (25%)</span>
              <span>Large (50%)</span>
            </div>
          </div>

          {/* Distance from Outer Margin */}
          <div>
            <div className="flex justify-between items-center text-xs text-zinc-300 font-medium mb-1.5">
              <span>Distance from Outer Edge</span>
              <span className="font-mono text-blue-400 font-semibold">
                {placement.marginPercent}%
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={15}
              value={placement.marginPercent}
              onChange={(e) =>
                onPlacementChange({
                  ...placement,
                  marginPercent: Number(e.target.value),
                })
              }
              className="w-full accent-blue-500 h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-zinc-500 mt-1">
              <span>Flush (1%)</span>
              <span>Standard (5%)</span>
              <span>Deep (15%)</span>
            </div>
          </div>

          {/* Opacity */}
          <div>
            <div className="flex justify-between items-center text-xs text-zinc-300 font-medium mb-1.5">
              <span>Ink Opacity</span>
              <span className="font-mono text-blue-400 font-semibold">
                {Math.round(placement.opacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={40}
              max={100}
              value={Math.round(placement.opacity * 100)}
              onChange={(e) =>
                onPlacementChange({
                  ...placement,
                  opacity: Number(e.target.value) / 100,
                })
              }
              className="w-full accent-blue-500 h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
            />
          </div>

          {/* Slight Slanted Angle */}
          <div>
            <div className="flex justify-between items-center text-xs text-zinc-300 font-medium mb-1.5">
              <span>Rotation Angle</span>
              <span className="font-mono text-blue-400 font-semibold">
                {placement.rotation}°
              </span>
            </div>
            <input
              type="range"
              min={-20}
              max={20}
              value={placement.rotation}
              onChange={(e) =>
                onPlacementChange({
                  ...placement,
                  rotation: Number(e.target.value),
                })
              }
              className="w-full accent-blue-500 h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-zinc-500 mt-1">
              <span>-20°</span>
              <span>Level (0°)</span>
              <span>+20°</span>
            </div>
          </div>
        </div>

        {/* TARGET PAGES SELECTOR */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
            Pages to Stamp
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'all', label: `All Pages (${totalPages})` },
              { id: 'all-except-first', label: 'Except 1st (Cover)' },
              { id: 'last-only', label: 'Last Page Only' },
            ].map((tgt) => (
              <button
                key={tgt.id}
                type="button"
                onClick={() => handleTargetPagesChange(tgt.id as TargetPagesOption)}
                className={`py-2 px-2 text-xs font-semibold rounded-xl border text-center transition-all duration-150 active:scale-95 cursor-pointer ${
                  placement.targetPages === tgt.id
                    ? 'bg-blue-950/60 border-blue-500 text-blue-300 shadow-xs'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                {tgt.label}
              </button>
            ))}
          </div>
        </div>

        {/* DATE STAMP TOGGLE */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-[#0d0d12] rounded-xl border border-zinc-800">
          <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-zinc-300 select-none">
            <input
              type="checkbox"
              checked={placement.includeDate}
              onChange={(e) =>
                onPlacementChange({
                  ...placement,
                  includeDate: e.target.checked,
                })
              }
              className="rounded border-zinc-700 bg-zinc-900 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
            />
            <Calendar className="w-3.5 h-3.5 text-blue-400" />
            Add Date Text Under Signature
          </label>

          {placement.includeDate && (
            <input
              type="text"
              value={placement.dateText}
              onChange={(e) =>
                onPlacementChange({
                  ...placement,
                  dateText: e.target.value,
                })
              }
              placeholder="e.g. Date: Sep 19, 2026"
              className="px-3 py-1.5 text-xs bg-zinc-900 text-white border border-zinc-700 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 max-w-xs"
            />
          )}
        </div>

        {/* THE SINGLE TAP ACTION HERO BUTTON */}
        <div className="pt-2">
          <button
            type="button"
            onClick={onApplySingleTap}
            className="w-full group relative overflow-hidden bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-500 hover:via-indigo-500 hover:to-blue-600 text-white font-bold py-3.5 px-6 rounded-2xl shadow-lg shadow-blue-500/25 active:scale-[0.99] transition-all flex items-center justify-center gap-3 cursor-pointer"
          >
            <div className="p-1.5 bg-white/20 rounded-xl group-hover:scale-110 transition-transform">
              <Zap className="w-5 h-5 text-yellow-300 fill-yellow-300" />
            </div>
            <div className="text-left">
              <span className="block text-sm sm:text-base font-extrabold tracking-wide uppercase">
                Single Tap: Apply to All {totalPages} Pages
              </span>
              <span className="block text-xs font-normal text-blue-100/90">
                Stamps signature in the exact selected outer margin across the entire file
              </span>
            </div>
          </button>

          {/* Stamped Status Banner */}
          {isApplied && (
            <div className="mt-3 flex items-center justify-between px-3.5 py-2 bg-emerald-950/60 border border-emerald-800/60 rounded-xl text-emerald-300 text-xs font-medium animate-in fade-in slide-in-from-top-1">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Exact position applied to {stampedCount} of {totalPages} pages!
                </span>
              </div>
              <span className="text-[11px] text-emerald-400 font-semibold">
                Live in preview
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
