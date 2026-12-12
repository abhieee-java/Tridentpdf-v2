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
import { GlassButton, GlassTabs } from '@/components/liquid-glass';
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider';
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox';
import { GlassInput } from '@/components/liquid-glass/glass-input';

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
    <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.10] overflow-hidden">
      {/* Header */}
      <div className="p-3.5 xs:p-4 sm:p-5 border-b border-black/[0.08] dark:border-white/[0.08]">
        <div className="flex flex-col xs:flex-row xs:items-center justify-between gap-2.5">
          <div>
            <h2 className="text-sm xs:text-base font-bold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#0A84FF]" />
              2. Position & Synchronization
            </h2>
            <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5">
              Positions signature identically across all {totalPages} document pages
            </p>
          </div>

          <span className="self-start xs:self-auto text-xs font-semibold px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-[#141416] text-[#1D1D1F] dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/[0.08] shrink-0 tabular-nums">
            {totalPages} {totalPages === 1 ? 'Page' : 'Pages'} Total
          </span>
        </div>
      </div>

      <div className="p-3.5 xs:p-4 sm:p-5 space-y-4 xs:space-y-5">
        {/* Exact Location Synchronization Status Banner */}
        <div className="p-3 bg-[#0A84FF]/10 border border-[#0A84FF]/25 rounded-xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#0A84FF] text-white flex items-center justify-center shrink-0">
              <Lock className="w-3.5 h-3.5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Exact Page Location Synchronized
                </span>
                <span className="px-1.5 py-0.5 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 text-[10px] font-semibold rounded-sm border border-emerald-500/25">
                  ACTIVE
                </span>
              </div>
              <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] tabular-nums">
                Placement selected on Page {activePageIndex + 1} will stamp in the exact same spot on every page (X: {placement.xPercent}%, Y: {placement.yPercent}%)
              </p>
            </div>
          </div>
        </div>

        {/* MARGIN PLACEMENT OPTIONS */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D] mb-2">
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
                      ? 'border-[#0A84FF] bg-[#0A84FF]/15 text-[#0A84FF] dark:text-[#F5F5F7]'
                      : 'border-black/[0.08] dark:border-white/[0.10] hover:border-black/[0.16] dark:hover:border-white/[0.18] bg-black/[0.02] dark:bg-[#141416] text-[#1D1D1F] dark:text-[#F5F5F7]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <Icon
                      className={`w-4 h-4 ${
                        isSelected ? 'text-[#0A84FF]' : 'text-zinc-500 dark:text-[#98989D]'
                      }`}
                    />
                    <span className="text-xs font-semibold leading-none">
                      {opt.label}
                    </span>
                  </div>
                  <span className="text-[10px] text-[#6E6E73] dark:text-[#98989D] leading-tight">
                    {opt.subLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* SLIDERS: Scale & Outer Margin Padding */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#FAFAFC] dark:bg-[#141416] p-3.5 rounded-xl border border-black/[0.08] dark:border-white/[0.08]">
          {/* Signature Size */}
          <div>
            <RangeSlider
              size="sm"
              color="#0A84FF"
              min={10}
              max={50}
              value={placement.scalePercent}
              onChange={(val) =>
                onPlacementChange({
                  ...placement,
                  scalePercent: val,
                })
              }
              label="Signature Size (%)"
            />
            <div className="flex justify-between text-[10px] text-[#98989D] mt-1 tabular-nums">
              <span>Subtle (10%)</span>
              <span>Medium (25%)</span>
              <span>Large (50%)</span>
            </div>
          </div>

          {/* Distance from Outer Margin */}
          <div>
            <RangeSlider
              size="sm"
              color="#0A84FF"
              min={1}
              max={15}
              value={placement.marginPercent}
              onChange={(val) =>
                onPlacementChange({
                  ...placement,
                  marginPercent: val,
                })
              }
              label="Distance from Outer Edge (%)"
            />
            <div className="flex justify-between text-[10px] text-[#98989D] mt-1 tabular-nums">
              <span>Flush (1%)</span>
              <span>Standard (5%)</span>
              <span>Deep (15%)</span>
            </div>
          </div>

          {/* Opacity */}
          <div>
            <RangeSlider
              size="sm"
              color="#0A84FF"
              min={40}
              max={100}
              value={Math.round(placement.opacity * 100)}
              onChange={(val) =>
                onPlacementChange({
                  ...placement,
                  opacity: val / 100,
                })
              }
              label="Ink Opacity (%)"
            />
          </div>

          {/* Slight Slanted Angle */}
          <div>
            <RangeSlider
              size="sm"
              color="#0A84FF"
              min={-20}
              max={20}
              value={placement.rotation}
              onChange={(val) =>
                onPlacementChange({
                  ...placement,
                  rotation: val,
                })
              }
              label="Rotation Angle (°)"
            />
            <div className="flex justify-between text-[10px] text-[#98989D] mt-1 tabular-nums">
              <span>-20°</span>
              <span>Level (0°)</span>
              <span>+20°</span>
            </div>
          </div>
        </div>

        {/* TARGET PAGES SELECTOR */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[#98989D] mb-2">
            Pages to Stamp
          </label>
          <GlassTabs<TargetPagesOption>
            aria-label="Pages to stamp"
            size="sm"
            className="w-full"
            highlightClassName="bg-[#0071E3] dark:bg-[#0A84FF] text-white"
            value={placement.targetPages}
            onValueChange={handleTargetPagesChange}
            options={[
              { value: 'all', label: `All Pages (${totalPages})` },
              { value: 'all-except-first', label: 'Except 1st (Cover)' },
              { value: 'last-only', label: 'Last Page Only' },
            ]}
          />
        </div>

        {/* DATE STAMP TOGGLE */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-[#F5F5F7] dark:bg-[#141416] rounded-xl border border-black/[0.08] dark:border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-[#0A84FF] shrink-0" />
            <Checkbox
              size="sm"
              color="#0A84FF"
              checked={Boolean(placement.includeDate)}
              onChange={(checked) =>
                onPlacementChange({
                  ...placement,
                  includeDate: checked,
                })
              }
              label="Add Date Text Under Signature"
            />
          </div>

          {placement.includeDate && (
            <div className="w-full sm:w-auto max-w-xs">
              <GlassInput
                size="sm"
                material="tinted"
                aria-label="Date Stamp Text"
                value={placement.dateText}
                onValueChange={(val) =>
                  onPlacementChange({
                    ...placement,
                    dateText: val,
                  })
                }
                placeholder="e.g. Date: Sep 19, 2026"
                className="bg-white/[0.07] text-[#F5F5F7]"
              />
            </div>
          )}
        </div>

        {/* THE SINGLE TAP ACTION HERO BUTTON */}
        <div className="pt-2">
          <GlassButton
            type="button"
            material="tinted"
            size="xl"
            onClick={onApplySingleTap}
            className="w-full group bg-[#0A84FF] hover:bg-[#1E8EFF] text-white font-semibold flex items-center justify-center gap-3 px-6"
          >
            <span className="p-1.5 bg-white/15 rounded-xl shrink-0">
              <Zap className="w-5 h-5 text-white" />
            </span>
            <span className="text-left leading-tight">
              <span className="block text-sm sm:text-base font-bold tracking-tight tabular-nums">
                Single Tap: Apply to All {totalPages} Pages
              </span>
              <span className="block text-xs font-normal text-white/85 truncate">
                Stamps signature in the exact selected outer margin across the entire file
              </span>
            </span>
          </GlassButton>

          {/* Stamped Status Banner */}
          {isApplied && (
            <div className="mt-3 flex items-center justify-between px-3.5 py-2 bg-emerald-500/12 border border-emerald-500/25 rounded-xl text-emerald-300 text-xs font-medium animate-in fade-in slide-in-from-top-1 tabular-nums">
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
