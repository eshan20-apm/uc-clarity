"use client";

import React from "react";
import { Sparkles } from "lucide-react";
import { useApp } from "@/components/AppContext";
import type { CategoryId, ScreenName, ToolName } from "@/lib/types";

export function ClarityFloatingPill({
  screen,
  category,
  toolHint,
  hasCartBar = false,
}: {
  screen: ScreenName;
  category: CategoryId;
  toolHint?: ToolName;
  hasCartBar?: boolean;
}) {
  const { openClarity, clarityConfig } = useApp();

  if (clarityConfig) return null;

  return (
    <div
      className={`fixed z-25 pointer-events-none left-1/2 -translate-x-1/2 w-full max-w-[430px] px-4 flex justify-end ${
        hasCartBar ? "bottom-[168px]" : "bottom-[72px]"
      }`}
    >
      <button
        type="button"
        onClick={() =>
          openClarity({
            screen,
            category,
            toolHint,
          })
        }
        className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#0D9488] text-white text-xs font-semibold shadow-lg hover:opacity-95 active:scale-[0.97] transition cursor-pointer"
      >
        <Sparkles className="w-3.5 h-3.5" />
        <span>UC Clarity</span>
      </button>
    </div>
  );
}
