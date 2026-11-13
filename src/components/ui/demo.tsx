"use client";

import * as React from "react";
import { SunMoonThemeToggle } from "@/components/ui/sun-moon-theme-toggle";
import { UploadTray } from "@/components/ui/upload-tray";

const settings = {
  size: 50,
  duration: 1740,
  autoplay: false,
  sky: true,
};

const CCGATHER_URL = "https://ccgather.com/?utm_source=21st&utm_medium=component&utm_campaign=theme_toggle";

export default function Demo(props: Partial<typeof settings>) {
  const s = { ...settings, ...props };
  const toggleRef = React.useRef<HTMLButtonElement>(null);

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-start gap-10 bg-background p-6 sm:p-12">
      {/* 1. Theme Toggle Showcase */}
      <div className="flex flex-col items-center justify-center gap-4 text-center max-w-md pt-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-muted text-xs font-semibold text-muted-foreground border border-border">
          <span>Component 1</span> • <span>Celestial Theme Switcher</span>
        </div>
        <SunMoonThemeToggle ref={toggleRef} size={s.size} duration={s.duration} sky={s.sky} syncDocument />
        <div className="space-y-1">
          <p className="text-sm font-semibold text-foreground">The moon sets, the sun rises</p>
          <p className="text-xs text-muted-foreground">
            Physics-driven theme toggle with astronomical keyframe arcs and sky crossfade.
          </p>
        </div>
      </div>

      <div className="w-full max-w-lg border-t border-border/60" />

      {/* 2. devl.dev Upload Tray Showcase */}
      <div className="flex flex-col items-center justify-center gap-4 text-center w-full max-w-md">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/70 text-xs font-semibold text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900/60">
          <span>Component 2</span> • <span>devl.dev Fan-Out Upload Tray</span>
        </div>
        <div className="space-y-1">
          <p className="text-base font-bold text-foreground">Interactive File Upload Tray</p>
          <p className="text-xs text-muted-foreground">
            Cards fan out with dog-ear badges, rotation tilt, and spring physics. Drop files or watch demo queue.
          </p>
        </div>

        <UploadTray
          initialFiles={[
            { name: "Executive-Summary.pdf", size: 3_450_000 },
            { name: "Identity-Verification.png", size: 1_280_000 },
          ]}
          className="w-full mt-2"
        />
      </div>
    </div>
  );
}
