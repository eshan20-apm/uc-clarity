"use client";

import React from "react";
import { CheckCircle2, AlertCircle, Cpu, Database, Shield, Timer } from "lucide-react";
import { useApp } from "@/components/AppContext";

export function AgentTraceDrawer() {
  const { lastTrace } = useApp();

  if (!lastTrace) {
    return (
      <div className="mt-3 rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] p-3 text-[11px] text-[#52525B]">
        <p className="font-semibold text-[#111111]">Agent Trace Ready</p>
        <p className="mt-0.5">
          Trigger any UC Clarity action to inspect tool selection, retrieved RAG
          chunks, guardrail checks, and latency.
        </p>
      </div>
    );
  }

  const guardrails = [
    {
      label: "Zero Hallucinated Prices",
      ok: lastTrace.guardrails_passed.zero_hallucinated_prices,
    },
    {
      label: "Non-Pushy Check",
      ok: lastTrace.guardrails_passed.non_pushy_check,
    },
    {
      label: "Photo Human-Confirm",
      ok: lastTrace.guardrails_passed.photo_human_confirm,
    },
    {
      label: "No Discounts / Vendor Referral",
      ok: lastTrace.guardrails_passed.no_competitor_or_discount,
    },
  ];

  return (
    <div className="mt-3 rounded-2xl bg-[#111111] text-zinc-100 p-3.5 text-[11px] space-y-2.5 shadow-lg">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
        <div className="flex items-center gap-1.5 font-semibold text-white">
          <Cpu className="w-3.5 h-3.5 text-indigo-400" />
          <span>Tool:</span>
          <code className="text-teal-300 font-mono text-[11px]">
            {lastTrace.selected_tool}
          </code>
        </div>
        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-zinc-200">
          <Timer className="w-3 h-3" />
          {lastTrace.latency_ms} ms
        </span>
      </div>

      <div className="flex items-center justify-between text-[10px] text-zinc-300">
        <span>
          Mode:{" "}
          <strong className="text-white">{lastTrace.execution_mode}</strong>
        </span>
        <span>{new Date(lastTrace.timestamp).toLocaleTimeString()}</span>
      </div>

      {/* Retrieved RAG Chunks */}
      <div className="space-y-1">
        <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
          <Database className="w-3 h-3" />
          <span>Retrieved RAG Chunks ({lastTrace.retrieved_chunks.length})</span>
        </div>
        <div className="space-y-1">
          {lastTrace.retrieved_chunks.map((chunk) => (
            <div
              key={chunk.id}
              className="flex items-center justify-between gap-2 bg-white/5 rounded-lg px-2 py-1"
            >
              <span className="truncate text-zinc-200">
                <code className="text-indigo-300 mr-1">{chunk.id}</code>
                {chunk.title}
              </span>
              <span className="shrink-0 text-[10px] text-teal-300 font-mono">
                {chunk.score.toFixed(2)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Guardrail Checks */}
      <div className="space-y-1 pt-1 border-t border-white/10">
        <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
          <Shield className="w-3 h-3" />
          <span>Guardrail Checks</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {guardrails.map((g) => (
            <div
              key={g.label}
              className="flex items-center gap-1 text-[10px] bg-white/5 rounded-md px-2 py-1"
            >
              {g.ok ? (
                <CheckCircle2 className="w-3 h-3 text-teal-400 shrink-0" />
              ) : (
                <AlertCircle className="w-3 h-3 text-amber-400 shrink-0" />
              )}
              <span className="truncate">{g.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
