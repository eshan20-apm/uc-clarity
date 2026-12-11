"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Sparkles,
  Mic,
  MicOff,
  Camera,
  Send,
  Loader2,
  Trash2,
} from "lucide-react";
import { getCategoryMeta } from "@/lib/categories";
import { getServicesByCategory, RATE_CARDS, SERVICES } from "@/lib/pricing";
import { useApp } from "@/components/AppContext";
import { QuoteComparatorCard } from "@/components/clarity-cards/QuoteComparatorCard";
import { BillSimulatorCard } from "@/components/clarity-cards/BillSimulatorCard";
import { FairQuoteVerifierCard } from "@/components/clarity-cards/FairQuoteVerifierCard";
import { HomeCareCheckinCard } from "@/components/clarity-cards/HomeCareCheckinCard";
import type {
  CategoryId,
  ClarityAgentRequest,
  ClarityAgentResponse,
  ClarityStructuredInputs,
  ToolName,
} from "@/lib/types";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: {
    0: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image"));
      img.onload = () => {
        const maxDim = 720;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function ClaritySheet() {
  const {
    clarityConfig,
    closeClarity,
    city,
    setLastTrace,
    recordCheckinResult,
  } = useApp();

  const [activeTool, setActiveTool] = useState<ToolName>("simulate_all_in_bill");
  const [activeCategory, setActiveCategory] =
    useState<CategoryId>("ac_appliance");
  const [selectedServiceId, setSelectedServiceId] = useState("ac_foam_jet");

  // Local Quote Comparator state
  const [localQuoteInput, setLocalQuoteInput] = useState("500");

  // Bill Simulator state
  const [unitType, setUnitType] = useState("Split AC (1.5 Ton)");
  const [symptom, setSymptom] = useState("Routine servicing");
  const [lastServiced, setLastServiced] = useState("6+ months ago");

  // On-site Verifier state
  const [addonId, setAddonId] = useState("ac_gas_refill");
  const [quotedExtraInput, setQuotedExtraInput] = useState("3500");
  const [cooledInitially, setCooledInitially] = useState<boolean | null>(true);
  const [psiGaugeShown, setPsiGaugeShown] = useState<boolean | null>(false);

  // Check-in state
  const [bookingId, setBookingId] = useState("bk_done_kitchen_45");

  // Shared Multimodal Inputs & Result
  const [textInput, setTextInput] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ClarityAgentResponse | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    if (!clarityConfig) return;

    const nextCat = clarityConfig.category;
    const defaultTool: ToolName =
      clarityConfig.toolHint ??
      (clarityConfig.screen === "bookings"
        ? "verify_onsite_quote"
        : clarityConfig.screen === "home"
          ? "run_home_care_checkin"
          : "simulate_all_in_bill");

    const catMeta = getCategoryMeta(nextCat);
    const catServices = getServicesByCategory(nextCat);

    setActiveCategory(nextCat);
    setActiveTool(defaultTool);
    setSelectedServiceId(clarityConfig.serviceId ?? catServices[0].id);
    setUnitType(catMeta.unitOptions[0]);
    setSymptom(catMeta.symptomOptions[0]);
    const nextAddonId = clarityConfig.addonId ?? catMeta.defaultAddonId;
    const nextRc = RATE_CARDS.find((r) => r.id === nextAddonId) ?? RATE_CARDS[0];
    setAddonId(nextAddonId);
    setQuotedExtraInput(
      String(
        clarityConfig.quotedAmount ??
          (nextAddonId === "ac_gas_refill" ? 3500 : nextRc.standard_price + 250)
      )
    );
    setBookingId(
      clarityConfig.bookingId ??
        (nextCat === "kitchen_bath_cleaning"
          ? "bk_done_kitchen_45"
          : "bk_done_ac_60")
    );
    setTextInput(clarityConfig.prefillMessage ?? "");
    setImageDataUrl(null);
    setVoiceNote(null);
    setErrorMsg(null);
    setResult(null);
  }, [clarityConfig]);

  if (!clarityConfig) return null;

  async function callClarityAgent(params: {
    userMessage: string;
    toolHint?: ToolName;
    categoryOverride?: CategoryId;
    structuredInputs?: ClarityStructuredInputs;
    imageOverride?: string | null;
  }) {
    if (!clarityConfig) return;
    setLoading(true);
    setErrorMsg(null);

    const cat = params.categoryOverride ?? activeCategory;
    const reqBody: ClarityAgentRequest = {
      current_screen: clarityConfig.screen,
      active_category: cat,
      city,
      user_message: params.userMessage,
      active_tool_hint: params.toolHint,
      structured_inputs: params.structuredInputs,
      optional_image_base64:
        params.imageOverride !== undefined ? params.imageOverride : imageDataUrl,
    };

    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reqBody),
      });
      if (!res.ok) {
        throw new Error("Request failed");
      }
      const data = (await res.json()) as ClarityAgentResponse;
      setResult(data);
      setActiveTool(data.tool_used);
      setLastTrace(data.trace);

      if (
        data.card_payload.kind === "run_home_care_checkin" &&
        !data.card_payload.requires_human_confirmation
      ) {
        recordCheckinResult(
          data.card_payload.booking_id,
          data.card_payload.condition_status,
          data.card_payload.status_badge
        );
      }
    } catch {
      setErrorMsg("Could not reach UC Clarity right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleVoiceToggle() {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = w.SpeechRecognition ?? w.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceNote(
        "Voice input isn't supported in this browser — please type below."
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = "en-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript ?? "";
        if (transcript) {
          setTextInput(transcript);
          setVoiceNote(`Heard: "${transcript}"`);
        }
      };
      rec.onerror = () => {
        setListening(false);
        setVoiceNote("Couldn't capture audio — you can type your question below.");
      };
      rec.onend = () => {
        setListening(false);
      };
      recognitionRef.current = rec;
      setVoiceNote("Listening... speak naturally.");
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setVoiceNote("Microphone unavailable — please type below.");
    }
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setImageDataUrl(dataUrl);
      if (activeTool === "run_home_care_checkin" || activeTool === "simulate_all_in_bill") {
        await callClarityAgent({
          userMessage:
            textInput || "Please inspect this uploaded photo before recommending.",
          toolHint: activeTool,
          structuredInputs: {
            booking_id: bookingId,
            service_id: selectedServiceId,
            human_confirmed_issue: null,
          },
          imageOverride: dataUrl,
        });
      }
    } catch {
      setErrorMsg("Could not read that image. Try a JPEG or PNG file.");
    }
  }

  function handleFreeTextSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!textInput.trim() && !imageDataUrl) return;
    callClarityAgent({
      userMessage: textInput.trim() || "Inspect uploaded photo",
      structuredInputs:
        imageDataUrl && activeTool === "run_home_care_checkin"
          ? { booking_id: bookingId, human_confirmed_issue: null }
          : undefined,
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="UC Clarity Assistant"
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/45"
    >
      <div className="w-full max-w-[430px] max-h-[88vh] bg-white rounded-t-3xl shadow-2xl border-t border-[#E5E7EB] flex flex-col overflow-hidden">
        {/* Sheet Header */}
        <div className="px-4 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#0D9488] text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#111111] leading-tight">
                UC Clarity
              </h2>
              <p className="text-[10px] text-[#52525B]">
                Deterministic rate cards · {city}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close UC Clarity"
            onClick={closeClarity}
            className="p-1.5 rounded-full bg-[#F5F5F7] text-[#111111] hover:bg-[#E5E7EB] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-4">
          {/* Screen-Aware Quick-Action Chips */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setActiveTool("simulate_all_in_bill");
                setResult(null);
              }}
              className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                activeTool === "simulate_all_in_bill"
                  ? "bg-[#4F46E5] text-white border-[#4F46E5]"
                  : "bg-[#F5F5F7] text-[#111111] border-[#E5E7EB]"
              }`}
            >
              Estimate my real final bill
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTool("compare_local_quote");
                setResult(null);
              }}
              className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                activeTool === "compare_local_quote"
                  ? "bg-[#4F46E5] text-white border-[#4F46E5]"
                  : "bg-[#F5F5F7] text-[#111111] border-[#E5E7EB]"
              }`}
            >
              Compare with a local quote
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTool("verify_onsite_quote");
                setResult(null);
              }}
              className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                activeTool === "verify_onsite_quote"
                  ? "bg-[#4F46E5] text-white border-[#4F46E5]"
                  : "bg-[#F5F5F7] text-[#111111] border-[#E5E7EB]"
              }`}
            >
              Verify on-site quote
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTool("run_home_care_checkin");
                setResult(null);
              }}
              className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                activeTool === "run_home_care_checkin"
                  ? "bg-[#0D9488] text-white border-[#0D9488]"
                  : "bg-[#F5F5F7] text-[#111111] border-[#E5E7EB]"
              }`}
            >
              5-Second Health Check
            </button>
          </div>

          {/* Workflow 1: Local Quote Comparator Controls */}
          {activeTool === "compare_local_quote" && (
            <div className="rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] p-3.5 space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#111111] block">
                  Service to Compare
                </label>
                <select
                  value={selectedServiceId}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#E5E7EB] px-3 py-2 text-xs text-[#111111]"
                >
                  {SERVICES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (₹{s.base_price} + GST)
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#111111] block">
                  Local Vendor Quote (₹)
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={100}
                    max={25000}
                    value={localQuoteInput}
                    onChange={(e) => setLocalQuoteInput(e.target.value)}
                    className="flex-1 rounded-xl bg-white border border-[#E5E7EB] px-3 py-2 text-xs text-[#111111]"
                    placeholder="e.g. 500"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedServiceId("ac_foam_jet");
                      setLocalQuoteInput("500");
                      callClarityAgent({
                        userMessage: "Local guy quoted ₹500 for AC service",
                        toolHint: "compare_local_quote",
                        categoryOverride: "ac_appliance",
                        structuredInputs: {
                          service_id: "ac_foam_jet",
                          local_quote_amount: 500,
                        },
                      });
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E5E7EB] text-[11px] font-medium text-[#4F46E5] hover:bg-indigo-50 cursor-pointer shrink-0"
                  >
                    Try ₹500 AC
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  callClarityAgent({
                    userMessage: `Compare local vendor quote ₹${localQuoteInput || 500} for ${selectedServiceId}`,
                    toolHint: "compare_local_quote",
                    structuredInputs: {
                      service_id: selectedServiceId,
                      local_quote_amount: Number(localQuoteInput) || 500,
                    },
                  })
                }
                className="w-full py-2.5 rounded-xl bg-[#4F46E5] text-white text-xs font-semibold hover:bg-[#4338CA] disabled:opacity-60 cursor-pointer"
              >
                Compare Side-by-Side
              </button>
            </div>
          )}

          {/* Workflow 2: All-In Bill Simulator Controls */}
          {activeTool === "simulate_all_in_bill" && (
            <div className="rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] p-3.5 space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#111111] block">
                  1. Select Service
                </label>
                <select
                  value={selectedServiceId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedServiceId(nextId);
                    const svc = SERVICES.find((s) => s.id === nextId);
                    if (svc) {
                      const meta = getCategoryMeta(svc.category);
                      setActiveCategory(svc.category);
                      setUnitType(meta.unitOptions[0]);
                      setSymptom(meta.symptomOptions[0]);
                    }
                  }}
                  className="w-full rounded-xl bg-white border border-[#E5E7EB] px-3 py-2 text-xs text-[#111111]"
                >
                  {SERVICES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (Base ₹{s.base_price})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#111111] block">
                    2. Unit / Space
                  </label>
                  <select
                    value={unitType}
                    onChange={(e) => setUnitType(e.target.value)}
                    className="w-full rounded-xl bg-white border border-[#E5E7EB] px-2.5 py-2 text-[11px] text-[#111111]"
                  >
                    {getCategoryMeta(activeCategory).unitOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#111111] block">
                    3. Last Serviced
                  </label>
                  <select
                    value={lastServiced}
                    onChange={(e) => setLastServiced(e.target.value)}
                    className="w-full rounded-xl bg-white border border-[#E5E7EB] px-2.5 py-2 text-[11px] text-[#111111]"
                  >
                    <option value="3-6 months ago">3–6 months ago</option>
                    <option value="6+ months ago">6+ months ago</option>
                    <option value="Over 1 year ago">1+ year ago</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#111111] block">
                  4. Primary Need
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {getCategoryMeta(activeCategory).symptomOptions.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => setSymptom(sym)}
                      className={`px-2.5 py-1 rounded-full text-[11px] border cursor-pointer ${
                        symptom === sym
                          ? "bg-[#111111] text-white border-[#111111]"
                          : "bg-white text-[#52525B] border-[#E5E7EB]"
                      }`}
                    >
                      {sym}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  callClarityAgent({
                    userMessage: `Simulate all-in bill for ${selectedServiceId} (${unitType}, ${symptom}, ${lastServiced})`,
                    toolHint: "simulate_all_in_bill",
                    structuredInputs: {
                      service_id: selectedServiceId,
                      unit_type: unitType,
                      symptom,
                      last_serviced: lastServiced,
                    },
                  })
                }
                className="w-full py-2.5 rounded-xl bg-[#0D9488] text-white text-xs font-semibold hover:bg-[#0F766E] disabled:opacity-60 cursor-pointer"
              >
                Simulate Real Bill + 18% GST
              </button>
            </div>
          )}

          {/* Workflow 3: Live Fair-Quote On-Site Verifier Controls */}
          {activeTool === "verify_onsite_quote" && (
            <div className="rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] p-3.5 space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2 space-y-1">
                  <label className="text-[11px] font-semibold text-[#111111] block">
                    Quoted Extra Repair
                  </label>
                  <select
                    value={addonId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setAddonId(id);
                      const rc = RATE_CARDS.find((r) => r.id === id);
                      if (id === "ac_gas_refill") setQuotedExtraInput("3500");
                      else if (rc) setQuotedExtraInput(String(rc.standard_price + 200));
                      else setQuotedExtraInput("1500");
                    }}
                    className="w-full rounded-xl bg-white border border-[#E5E7EB] px-2.5 py-2 text-[11px] text-[#111111]"
                  >
                    {RATE_CARDS.map((rc) => (
                      <option key={rc.id} value={rc.id}>
                        {rc.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#111111] block">
                    Quote (₹)
                  </label>
                  <input
                    type="number"
                    value={quotedExtraInput}
                    onChange={(e) => setQuotedExtraInput(e.target.value)}
                    className="w-full rounded-xl bg-white border border-[#E5E7EB] px-2.5 py-2 text-xs text-[#111111]"
                  />
                </div>
              </div>

              {/* 2 Quick Yes/No Diagnostic Checks (Dynamic from Rate Card) */}
              {(() => {
                const activeRc =
                  RATE_CARDS.find((r) => r.id === addonId) ?? RATE_CARDS[0];
                const q1 =
                  activeRc.diagnostic_questions[0]?.prompt ??
                  "Did the AC cool at all for the first 10 mins?";
                const q2 =
                  activeRc.diagnostic_questions[1]?.prompt ??
                  "Did the pro show a physical gauge / instrument reading?";
                return (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between gap-2 bg-white rounded-xl border border-[#E5E7EB] px-3 py-2">
                      <span className="text-[11px] text-[#111111] font-medium">
                        {q1}
                      </span>
                      <div className="flex gap-1 shrink-0">
                        {[true, false].map((val) => (
                          <button
                            key={String(val)}
                            type="button"
                            onClick={() => setCooledInitially(val)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                              cooledInitially === val
                                ? "bg-[#111111] text-white border-[#111111]"
                                : "bg-[#F5F5F7] text-[#52525B] border-[#E5E7EB]"
                            }`}
                          >
                            {val ? "Yes" : "No"}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 bg-white rounded-xl border border-[#E5E7EB] px-3 py-2">
                      <span className="text-[11px] text-[#111111] font-medium">
                        {q2}
                      </span>
                      <div className="flex gap-1 shrink-0">
                        {[true, false].map((val) => (
                          <button
                            key={String(val)}
                            type="button"
                            onClick={() => setPsiGaugeShown(val)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                              psiGaugeShown === val
                                ? "bg-[#111111] text-white border-[#111111]"
                                : "bg-[#F5F5F7] text-[#52525B] border-[#E5E7EB]"
                            }`}
                          >
                            {val ? "Yes" : "No"}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}

              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  callClarityAgent({
                    userMessage: `Verify on-site quote ₹${quotedExtraInput || 3500} for ${addonId}`,
                    toolHint: "verify_onsite_quote",
                    structuredInputs: {
                      addon_id: addonId,
                      quoted_amount: Number(quotedExtraInput) || 3500,
                      cooled_initially: cooledInitially,
                      psi_gauge_shown: psiGaugeShown,
                    },
                  })
                }
                className="w-full py-2.5 rounded-xl bg-[#4F46E5] text-white text-xs font-semibold hover:bg-[#4338CA] disabled:opacity-60 cursor-pointer"
              >
                Check Rate Card &amp; Proof Steps
              </button>
            </div>
          )}

          {/* Workflow 4: Smart Home-Care Check-In Controls */}
          {activeTool === "run_home_care_checkin" && (
            <div className="rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#111111]">
                  5-Second Health Check
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCategory("kitchen_bath_cleaning");
                      setBookingId("bk_done_kitchen_45");
                      setResult(null);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border cursor-pointer ${
                      activeCategory === "kitchen_bath_cleaning"
                        ? "bg-[#111111] text-white border-[#111111]"
                        : "bg-white text-[#52525B] border-[#E5E7EB]"
                    }`}
                  >
                    Kitchen (45d)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCategory("ac_appliance");
                      setBookingId("bk_done_ac_60");
                      setResult(null);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border cursor-pointer ${
                      activeCategory === "ac_appliance"
                        ? "bg-[#111111] text-white border-[#111111]"
                        : "bg-white text-[#52525B] border-[#E5E7EB]"
                    }`}
                  >
                    Split AC (60d)
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-[#52525B]">
                Tap current condition (or upload a photo below):
              </p>

              <div className="grid grid-cols-3 gap-1.5">
                {activeCategory === "ac_appliance" ? (
                  <>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() =>
                        callClarityAgent({
                          userMessage: "AC check-in: Cooling great",
                          toolHint: "run_home_care_checkin",
                          structuredInputs: {
                            booking_id: bookingId,
                            condition_status: "cooling_great",
                          },
                        })
                      }
                      className="p-2 rounded-xl bg-white border border-[#E5E7EB] text-[11px] font-semibold text-[#111111] hover:border-[#0D9488] cursor-pointer"
                    >
                      Cooling great
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() =>
                        callClarityAgent({
                          userMessage: "AC check-in: Weak airflow or noise",
                          toolHint: "run_home_care_checkin",
                          structuredInputs: {
                            booking_id: bookingId,
                            condition_status: "weak_airflow",
                          },
                        })
                      }
                      className="p-2 rounded-xl bg-white border border-[#E5E7EB] text-[11px] font-semibold text-[#111111] hover:border-[#4F46E5] cursor-pointer"
                    >
                      Weak airflow / noise
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() =>
                        callClarityAgent({
                          userMessage: "AC check-in: Water dripping indoors",
                          toolHint: "run_home_care_checkin",
                          structuredInputs: {
                            booking_id: bookingId,
                            condition_status: "water_dripping",
                          },
                        })
                      }
                      className="p-2 rounded-xl bg-white border border-[#E5E7EB] text-[11px] font-semibold text-[#111111] hover:border-[#4F46E5] cursor-pointer"
                    >
                      Water dripping
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() =>
                        callClarityAgent({
                          userMessage: "Kitchen check-in: Still spotless",
                          toolHint: "run_home_care_checkin",
                          structuredInputs: {
                            booking_id: bookingId,
                            condition_status: "still_spotless",
                          },
                        })
                      }
                      className="p-2 rounded-xl bg-white border border-[#E5E7EB] text-[11px] font-semibold text-[#111111] hover:border-[#0D9488] cursor-pointer"
                    >
                      Still spotless
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() =>
                        callClarityAgent({
                          userMessage: "Kitchen check-in: Light grease or stains",
                          toolHint: "run_home_care_checkin",
                          structuredInputs: {
                            booking_id: bookingId,
                            condition_status: "light_grease",
                          },
                        })
                      }
                      className="p-2 rounded-xl bg-white border border-[#E5E7EB] text-[11px] font-semibold text-[#111111] hover:border-[#4F46E5] cursor-pointer"
                    >
                      Light grease / stains
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() =>
                        callClarityAgent({
                          userMessage: "Kitchen check-in: Heavy buildup",
                          toolHint: "run_home_care_checkin",
                          structuredInputs: {
                            booking_id: bookingId,
                            condition_status: "heavy_buildup",
                          },
                        })
                      }
                      className="p-2 rounded-xl bg-white border border-[#E5E7EB] text-[11px] font-semibold text-[#111111] hover:border-[#4F46E5] cursor-pointer"
                    >
                      Heavy buildup
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Attached Photo Thumbnail Preview */}
          {imageDataUrl && (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] p-2">
              <div className="flex items-center gap-2">
                <img
                  src={imageDataUrl}
                  alt="Uploaded check-in preview"
                  className="w-11 h-11 rounded-lg object-cover border border-[#E5E7EB]"
                />
                <div className="text-[11px]">
                  <p className="font-semibold text-[#111111]">Photo attached</p>
                  <p className="text-[#52525B]">
                    Human confirmation guardrail active
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => setImageDataUrl(null)}
                className="p-1.5 rounded-lg text-[#52525B] hover:bg-white cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Loading / Error State */}
          {loading && (
            <div className="rounded-2xl bg-[#F5F5F7] p-4 flex items-center gap-2.5 text-xs text-[#52525B]">
              <Loader2 className="w-4 h-4 animate-spin text-[#4F46E5]" />
              <span>Checking UC rate cards &amp; knowledge base...</span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          {/* Structured Agent Output */}
          {result && !loading && (
            <div className="space-y-2.5">
              <p className="text-xs text-[#111111] leading-relaxed bg-[#F5F5F7]/70 rounded-xl px-3 py-2 border border-[#E5E7EB]">
                {result.assistant_note}
              </p>

              {result.card_payload.kind === "compare_local_quote" && (
                <QuoteComparatorCard payload={result.card_payload} />
              )}

              {result.card_payload.kind === "simulate_all_in_bill" && (
                <BillSimulatorCard
                  payload={result.card_payload}
                  onConfirmPhotoSymptom={(confirmed) => {
                    callClarityAgent({
                      userMessage: confirmed
                        ? "Confirmed physical issue present in person"
                        : "Confirmed routine upkeep only",
                      toolHint: "simulate_all_in_bill",
                      structuredInputs: {
                        service_id: selectedServiceId,
                        unit_type: unitType,
                        symptom: confirmed ? "Active issue / buildup" : "Routine servicing",
                        last_serviced: lastServiced,
                        human_confirmed_issue: confirmed,
                      },
                    });
                  }}
                />
              )}

              {result.card_payload.kind === "verify_onsite_quote" && (
                <FairQuoteVerifierCard payload={result.card_payload} />
              )}

              {result.card_payload.kind === "run_home_care_checkin" && (
                <HomeCareCheckinCard
                  payload={result.card_payload}
                  onConfirmPhotoIssue={(confirmed) => {
                    callClarityAgent({
                      userMessage: confirmed
                        ? "Confirmed sticky grease or active issue in person"
                        : "Confirmed no sticky grease or fault in person",
                      toolHint: "run_home_care_checkin",
                      structuredInputs: {
                        booking_id: bookingId,
                        condition_status: confirmed
                          ? activeCategory === "ac_appliance"
                            ? "weak_airflow"
                            : "light_grease"
                          : activeCategory === "ac_appliance"
                            ? "cooling_great"
                            : "still_spotless",
                        human_confirmed_issue: confirmed,
                      },
                    });
                  }}
                />
              )}
            </div>
          )}
        </div>

        {/* Sticky Bottom Multimodal Bar (Voice + Photo + Free-Text) */}
        <form
          onSubmit={handleFreeTextSubmit}
          className="border-t border-[#E5E7EB] bg-white px-3 py-2.5 space-y-1.5"
        >
          {voiceNote && (
            <p className="text-[10px] text-[#4F46E5] px-1">{voiceNote}</p>
          )}
          <div className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <button
              type="button"
              aria-label="Upload photo"
              title="Upload photo"
              onClick={() => fileInputRef.current?.click()}
              className="p-2 rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] text-[#111111] hover:bg-[#E5E7EB]/60 cursor-pointer shrink-0"
            >
              <Camera className="w-4 h-4" />
            </button>

            <button
              type="button"
              aria-label={listening ? "Stop voice input" : "Start voice input"}
              title="Voice input"
              onClick={handleVoiceToggle}
              className={`p-2 rounded-xl border cursor-pointer shrink-0 transition ${
                listening
                  ? "bg-red-50 border-red-300 text-red-600"
                  : "bg-[#F5F5F7] border-[#E5E7EB] text-[#111111] hover:bg-[#E5E7EB]/60"
              }`}
            >
              {listening ? (
                <MicOff className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </button>

            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder='Ask e.g. "Local guy quoted ₹500 for AC"'
              className="flex-1 rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] px-3 py-2 text-xs text-[#111111] placeholder:text-[#71717A] focus:outline-none focus:border-[#4F46E5]"
            />

            <button
              type="submit"
              disabled={loading || (!textInput.trim() && !imageDataUrl)}
              aria-label="Send message"
              className="p-2 rounded-xl bg-[#111111] text-white hover:bg-[#27272A] disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
