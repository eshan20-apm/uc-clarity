"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Sparkles,
  Mic,
  MicOff,
  Camera,
  Video,
  Send,
  Loader2,
  Trash2,
  CheckCircle2,
  Clock,
  ArrowRight,
  Eye,
  Languages,
} from "lucide-react";
import { RATE_CARDS, formatINR } from "@/lib/pricing";
import { useApp } from "@/components/AppContext";
import { QuoteComparatorCard } from "@/components/clarity-cards/QuoteComparatorCard";
import { BillSimulatorCard } from "@/components/clarity-cards/BillSimulatorCard";
import { FairQuoteVerifierCard } from "@/components/clarity-cards/FairQuoteVerifierCard";
import { HomeCareCheckinCard } from "@/components/clarity-cards/HomeCareCheckinCard";
import type {
  AudioAttachment,
  CategoryId,
  ClarityAgentRequest,
  ClarityAgentResponse,
  ClarityCardPayload,
  ClarityStructuredInputs,
  ConversationalAssistantPayload,
  MediaAttachment,
  ScreenName,
  ToolName,
} from "@/lib/types";

const INDIAN_VOICE_LANGUAGES = [
  { code: "auto", label: "Auto (All Indian Languages)" },
  { code: "hi-IN", label: "Hindi (हिन्दी)" },
  { code: "bn-IN", label: "Bengali (বাংলা)" },
  { code: "ta-IN", label: "Tamil (தமிழ்)" },
  { code: "te-IN", label: "Telugu (తెలుగు)" },
  { code: "mr-IN", label: "Marathi (मराठी)" },
  { code: "gu-IN", label: "Gujarati (ગુજરાતી)" },
  { code: "kn-IN", label: "Kannada (ಕನ್ನಡ)" },
  { code: "ml-IN", label: "Malayalam (മലയാളം)" },
  { code: "pa-IN", label: "Punjabi (ਪੰਜਾਬੀ)" },
  { code: "or-IN", label: "Odia (ଓଡ଼ିଆ)" },
  { code: "as-IN", label: "Assamese (অসমীয়া)" },
  { code: "ur-IN", label: "Urdu (اردو)" },
  { code: "en-IN", label: "English (India)" },
];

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

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  detectedLanguage?: string | null;
  mediaLabels?: string[];
  mediaPreviews?: string[];
  cardPayload?: ClarityCardPayload;
}

async function compressImageToAttachment(file: File): Promise<MediaAttachment> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image"));
      img.onload = () => {
        const maxDim = 768;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        const dataUrl = ctx
          ? (ctx.drawImage(img, 0, 0, canvas.width, canvas.height),
            canvas.toDataURL("image/jpeg", 0.78))
          : String(reader.result);
        resolve({
          kind: "image",
          mimeType: "image/jpeg",
          dataUrl,
          label: file.name,
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

async function extractVideoFrames(file: File): Promise<MediaAttachment[]> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;

    const cleanup = () => URL.revokeObjectURL(url);

    video.onerror = () => {
      cleanup();
      reject(new Error("Could not decode video"));
    };

    video.onloadedmetadata = async () => {
      try {
        const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
        const fractions = duration > 1 ? [0.15, 0.5, 0.85] : [0.2];
        const frames: MediaAttachment[] = [];

        for (const frac of fractions) {
          await new Promise<void>((resSeek) => {
            const onSeeked = () => {
              video.removeEventListener("seeked", onSeeked);
              const maxDim = 640;
              const vw = video.videoWidth || 640;
              const vh = video.videoHeight || 360;
              const scale = Math.min(1, maxDim / Math.max(vw, vh));
              const canvas = document.createElement("canvas");
              canvas.width = Math.round(vw * scale);
              canvas.height = Math.round(vh * scale);
              const ctx = canvas.getContext("2d");
              if (ctx) {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                frames.push({
                  kind: "video_frame",
                  mimeType: "image/jpeg",
                  dataUrl: canvas.toDataURL("image/jpeg", 0.72),
                  label: `${file.name} (${Math.round(frac * 100)}%)`,
                });
              }
              resSeek();
            };
            video.addEventListener("seeked", onSeeked);
            video.currentTime = Math.min(duration - 0.05, Math.max(0, duration * frac));
          });
        }

        cleanup();
        resolve(frames);
      } catch (err) {
        cleanup();
        reject(err);
      }
    };

    video.src = url;
  });
}

function getStarterChips(screen: ScreenName): string[] {
  if (screen === "bookings") {
    return [
      "Technician quoted extra — is it fair?",
      "Run a 5-second home care check",
      "I want to book another service",
    ];
  }
  if (screen === "services") {
    return [
      "Help me pick the right package",
      "Local guy quoted ₹500 for AC service",
      "Estimate my real final bill",
    ];
  }
  return [
    "I want to book a service",
    "Check my kitchen/AC photo or video",
    "Compare UC with a local quote",
  ];
}

function ConversationalCard({
  payload,
  onSelectQuickReply,
  onAddAndSelectSlot,
  onViewInServices,
}: {
  payload: ConversationalAssistantPayload;
  onSelectQuickReply: (text: string) => void;
  onAddAndSelectSlot: (serviceId: string) => void;
  onViewInServices: (category: CategoryId, serviceId: string) => void;
}) {
  return (
    <div className="space-y-2.5">
      {/* Past Service Record from Booking DB */}
      {payload.past_service_context && (
        <div className="rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] px-3 py-2 text-[11px] text-[#52525B] flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-[#4F46E5] shrink-0" />
          <span>{payload.past_service_context}</span>
        </div>
      )}

      {/* Honest Visual Condition Assessment */}
      {payload.visual_assessment && (
        <div
          className={`rounded-xl border p-3 space-y-1.5 text-[11px] ${
            payload.visual_condition === "clean"
              ? "bg-[#0D9488]/10 border-[#0D9488]/30"
              : "bg-[#F5F5F7] border-[#E5E7EB]"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-bold text-[#111111]">
              <Eye className="w-3.5 h-3.5 text-[#4F46E5]" />
              <span>Visual Inspection</span>
            </span>
            {payload.visual_condition === "clean" && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0D9488]">
                <CheckCircle2 className="w-3 h-3" />
                Looks Clean · No Service Needed
              </span>
            )}
          </div>
          <p className="text-[#111111] leading-snug">
            {payload.visual_assessment}
          </p>
        </div>
      )}

      {/* Free Upkeep Tip (When No Service Required) */}
      {payload.free_upkeep_tip && !payload.service_required && (
        <div className="rounded-xl bg-white border border-[#0D9488]/30 p-3 text-[11px] text-[#111111]">
          <span className="font-bold text-[#0D9488] block mb-0.5">
            Free Upkeep Tip (No Booking Needed)
          </span>
          {payload.free_upkeep_tip}
        </div>
      )}

      {/* Qualifying Questions / Customer Decision Chips */}
      {payload.qualifying_questions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {payload.qualifying_questions.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onSelectQuickReply(q)}
              className="px-3 py-1.5 rounded-full bg-white border border-[#4F46E5]/35 text-[11px] font-medium text-[#4F46E5] hover:bg-[#4F46E5]/5 cursor-pointer text-left transition"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Optional Recommended Service Card (ONLY when customer confirmed/asked for it) */}
      {payload.service_required && payload.recommended_service && (
        <div className="rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] p-3.5 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#4F46E5]">
                Matching Package (Your Choice)
              </span>
              <h4 className="text-xs font-bold text-[#111111] mt-0.5">
                {payload.recommended_service.name}
              </h4>
              <p className="text-[11px] text-[#52525B]">
                {payload.recommended_service.duration_mins} mins · Base{" "}
                {formatINR(payload.recommended_service.base_price)} + 18% GST{" "}
                {formatINR(payload.recommended_service.gst_amount)}
              </p>
            </div>
            <span className="text-sm font-bold text-[#111111] shrink-0">
              {formatINR(payload.recommended_service.all_in_total)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                onAddAndSelectSlot(payload.recommended_service!.service_id)
              }
              className="py-2 px-3 rounded-xl bg-[#111111] text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 hover:bg-[#27272A] cursor-pointer"
            >
              <span>Add &amp; Select Slot</span>
              <ArrowRight className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() =>
                onViewInServices(
                  payload.recommended_service!.category,
                  payload.recommended_service!.service_id
                )
              }
              className="py-2 px-3 rounded-xl bg-white border border-[#E5E7EB] text-[#111111] text-[11px] font-semibold hover:bg-zinc-50 cursor-pointer"
            >
              View Details
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function ClaritySheet() {
  const router = useRouter();
  const {
    clarityConfig,
    closeClarity,
    city,
    bookings,
    addToCart,
    setLastTrace,
    recordCheckinResult,
  } = useApp();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [textInput, setTextInput] = useState("");
  const [attachments, setAttachments] = useState<MediaAttachment[]>([]);
  const [listening, setListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState("auto");
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Quick interactive inline controls only when opened from specific action CTAs
  const [inlineVerifierOpen, setInlineVerifierOpen] = useState(false);
  const [addonId, setAddonId] = useState("ac_gas_refill");
  const [quotedExtraInput, setQuotedExtraInput] = useState("3500");
  const [cooledInitially, setCooledInitially] = useState<boolean | null>(true);
  const [psiGaugeShown, setPsiGaugeShown] = useState<boolean | null>(false);

  const [inlineCheckinOpen, setInlineCheckinOpen] = useState(false);
  const [checkinBookingId, setCheckinBookingId] = useState("bk_done_kitchen_45");
  const [activeCategory, setActiveCategory] =
    useState<CategoryId>("ac_appliance");

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!clarityConfig) return;

    setActiveCategory(clarityConfig.category);
    setTextInput(clarityConfig.prefillMessage ?? "");
    setAttachments([]);
    setVoiceNote(null);

    const isDirectVerifier =
      clarityConfig.toolHint === "verify_onsite_quote" &&
      Boolean(clarityConfig.bookingId);
    const isDirectCheckin =
      clarityConfig.toolHint === "run_home_care_checkin" &&
      Boolean(clarityConfig.bookingId);

    setInlineVerifierOpen(isDirectVerifier);
    setInlineCheckinOpen(isDirectCheckin);

    if (clarityConfig.addonId) {
      setAddonId(clarityConfig.addonId);
    }
    if (clarityConfig.quotedAmount) {
      setQuotedExtraInput(String(clarityConfig.quotedAmount));
    }
    if (clarityConfig.bookingId) {
      setCheckinBookingId(clarityConfig.bookingId);
    }

    const welcomeText = isDirectVerifier
      ? "Let's verify that extra quote against UC's standard rate card and required physical proof."
      : isDirectCheckin
        ? "Quick 5-second health check — tap how things are holding up or upload a photo/video. If no service is needed, I'll tell you honestly."
        : "Hi! I'm UC Clarity, your home-care assistant. Ask me anything, tell me what you'd like to book (I'll help pick the right package), or upload a photo/video for an honest assessment.";

    setMessages([
      {
        id: "welcome",
        role: "assistant",
        text: welcomeText,
      },
    ]);
  }, [clarityConfig]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    if (!clarityConfig) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
      recognitionRef.current?.stop();
      setListening(false);
    }
  }, [clarityConfig]);

  if (!clarityConfig) return null;

  async function sendToClarity(params: {
    userMessage: string;
    toolHint?: ToolName;
    structuredInputs?: ClarityStructuredInputs;
    mediaOverride?: MediaAttachment[];
    audioOverride?: AudioAttachment | null;
    displayUserBubble?: boolean;
  }) {
    if (!clarityConfig) return;

    const mediaToSend = params.mediaOverride ?? attachments;
    const audioToSend = params.audioOverride ?? null;
    const msgText = params.userMessage.trim();
    if (!msgText && mediaToSend.length === 0 && !audioToSend) return;

    const userMsgId = `u_${Date.now()}`;
    if (params.displayUserBubble !== false) {
      const userBubble: ChatMessage = {
        id: userMsgId,
        role: "user",
        text: audioToSend
          ? "Voice message (transcribing & detecting language...)"
          : msgText || "Uploaded media for inspection",
        mediaLabels: mediaToSend.map((m) => m.label ?? m.kind),
        mediaPreviews: mediaToSend.slice(0, 2).map((m) => m.dataUrl),
      };
      setMessages((prev) => [...prev, userBubble]);
    }

    setLoading(true);
    setTextInput("");
    setAttachments([]);
    setInlineVerifierOpen(false);
    setInlineCheckinOpen(false);

    const historyTurns = messages
      .filter((m) => m.id !== "welcome")
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    const reqBody: ClarityAgentRequest = {
      current_screen: clarityConfig.screen,
      active_category: activeCategory,
      city,
      user_message: audioToSend
        ? msgText
        : msgText || "Please inspect the attached photo/video.",
      messages: historyTurns,
      bookings_context: bookings.map((b) => ({
        id: b.id,
        title: b.title,
        serviceId: b.serviceId,
        category: b.category,
        status: b.status,
        completedDaysAgo: b.completedDaysAgo,
        technicianName: b.technicianName,
      })),
      media_attachments: mediaToSend,
      audio_attachment: audioToSend,
      preferred_voice_language: voiceLang,
      active_tool_hint: params.toolHint,
      structured_inputs: params.structuredInputs,
    };

    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reqBody),
      });
      if (!res.ok) throw new Error("API error");
      const data = (await res.json()) as ClarityAgentResponse;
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

      setMessages((prev) => {
        const updated = prev.map((m) => {
          if (m.id !== userMsgId || !audioToSend) return m;
          return {
            ...m,
            text: data.transcribed_query ?? "Voice message",
            detectedLanguage: data.detected_language ?? null,
          };
        });
        return [
          ...updated,
          {
            id: `a_${Date.now()}`,
            role: "assistant",
            text: data.assistant_note,
            cardPayload: data.card_payload,
          },
        ];
      });
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: "assistant",
          text: "I couldn't connect to UC Clarity right now. Please try again in a moment.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function startWebSpeechFallback() {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = w.SpeechRecognition ?? w.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceNote(
        "Microphone access isn't available here — please type in any Indian language below."
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = voiceLang === "auto" ? "en-IN" : voiceLang;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript ?? "";
        if (transcript) {
          setVoiceNote(null);
          sendToClarity({ userMessage: transcript });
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
      setVoiceNote("Listening via browser speech... speak naturally.");
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setVoiceNote("Microphone unavailable — please type below.");
    }
  }

  async function handleVoiceToggle() {
    // Stop active MediaRecorder recording and send to Gemini Audio
    if (listening && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setListening(false);
      setVoiceNote(null);
      return;
    }

    // Stop active Web Speech fallback
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    // Prefer native MediaRecorder -> Gemini Multimodal Audio for accurate all-India language auto-detection
    if (
      typeof navigator !== "undefined" &&
      navigator.mediaDevices?.getUserMedia &&
      typeof MediaRecorder !== "undefined"
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;

        const mimeCandidates = [
          "audio/webm;codecs=opus",
          "audio/webm",
          "audio/mp4",
          "audio/ogg",
        ];
        const chosenMime =
          mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";

        const recorder = chosenMime
          ? new MediaRecorder(stream, { mimeType: chosenMime })
          : new MediaRecorder(stream);

        audioChunksRef.current = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            audioChunksRef.current.push(ev.data);
          }
        };

        recorder.onstop = () => {
          const finalMime =
            recorder.mimeType || chosenMime || "audio/webm";
          const blob = new Blob(audioChunksRef.current, { type: finalMime });
          mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
          mediaRecorderRef.current = null;

          if (blob.size < 200) {
            setVoiceNote("Audio was too short — tap mic and speak for a second.");
            return;
          }

          const reader = new FileReader();
          reader.onloadend = () => {
            const dataUrl = String(reader.result);
            const cleanMime = finalMime.split(";")[0] || "audio/webm";
            sendToClarity({
              userMessage: "",
              audioOverride: { mimeType: cleanMime, dataUrl },
            });
          };
          reader.readAsDataURL(blob);
        };

        mediaRecorderRef.current = recorder;
        recorder.start();
        setListening(true);
        setVoiceNote(
          "Recording (auto-detects all Indian languages)... Tap mic again to send."
        );
        return;
      } catch {
        // Permission denied or device unavailable -> fall back cleanly
        startWebSpeechFallback();
        return;
      }
    }

    startWebSpeechFallback();
  }

  async function handleMediaUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      if (file.type.startsWith("video/")) {
        setVoiceNote("Extracting key frames from video...");
        const frames = await extractVideoFrames(file);
        setVoiceNote(null);
        setAttachments(frames);
      } else {
        const imgAtt = await compressImageToAttachment(file);
        setAttachments([imgAtt]);
      }
    } catch {
      setVoiceNote("Could not process that photo/video. Try JPEG, PNG, or MP4.");
    }
  }

  const starterChips = getStarterChips(clarityConfig.screen);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="UC Clarity Assistant"
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/45"
    >
      <div className="w-full max-w-[430px] h-[86vh] bg-white rounded-t-3xl shadow-2xl border-t border-[#E5E7EB] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between gap-2 bg-white">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#0D9488] text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#111111] leading-tight">
                UC Clarity Assistant
              </h2>
              <p className="text-[10px] text-[#52525B]">
                Honest advice · Booking help · Photo &amp; video checks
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

        {/* Scrollable Chat Thread */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3.5 bg-[#FAFAFB]">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === "user" ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  msg.role === "user"
                    ? "bg-[#111111] text-white rounded-br-sm"
                    : "bg-white border border-[#E5E7EB] text-[#111111] rounded-bl-sm shadow-xs"
                }`}
              >
                {msg.mediaPreviews && msg.mediaPreviews.length > 0 && (
                  <div className="flex gap-1.5 mb-2">
                    {msg.mediaPreviews.map((src, idx) => (
                      <img
                        key={idx}
                        src={src}
                        alt="Uploaded frame"
                        className="w-16 h-16 rounded-lg object-cover border border-white/20"
                      />
                    ))}
                  </div>
                )}
                {msg.detectedLanguage && (
                  <span className="inline-block text-[9px] font-semibold uppercase tracking-wider bg-white/15 text-teal-200 px-1.5 py-0.5 rounded mb-1">
                    {msg.detectedLanguage}
                  </span>
                )}
                <p>{msg.text}</p>
              </div>

              {/* Inline Structured Card */}
              {msg.cardPayload && (
                <div className="w-full mt-2">
                  {msg.cardPayload.kind === "respond_and_qualify" && (
                    <ConversationalCard
                      payload={msg.cardPayload}
                      onSelectQuickReply={(q) =>
                        sendToClarity({ userMessage: q })
                      }
                      onAddAndSelectSlot={(serviceId) => {
                        addToCart(serviceId);
                        closeClarity();
                        router.push("/slots");
                      }}
                      onViewInServices={(cat, serviceId) => {
                        closeClarity();
                        router.push(
                          `/services?category=${cat}&highlight=${serviceId}`
                        );
                      }}
                    />
                  )}

                  {msg.cardPayload.kind === "compare_local_quote" && (
                    <QuoteComparatorCard payload={msg.cardPayload} />
                  )}

                  {msg.cardPayload.kind === "simulate_all_in_bill" && (
                    <BillSimulatorCard
                      payload={msg.cardPayload}
                      onConfirmPhotoSymptom={(confirmed) =>
                        sendToClarity({
                          userMessage: confirmed
                            ? "Yes, issue is present in person"
                            : "No, routine upkeep only",
                          toolHint: "simulate_all_in_bill",
                          structuredInputs: {
                            service_id:
                              msg.cardPayload?.kind === "simulate_all_in_bill"
                                ? msg.cardPayload.service_id
                                : undefined,
                            human_confirmed_issue: confirmed,
                          },
                        })
                      }
                    />
                  )}

                  {msg.cardPayload.kind === "verify_onsite_quote" && (
                    <FairQuoteVerifierCard payload={msg.cardPayload} />
                  )}

                  {msg.cardPayload.kind === "run_home_care_checkin" && (
                    <HomeCareCheckinCard
                      payload={msg.cardPayload}
                      onConfirmPhotoIssue={(confirmed) =>
                        sendToClarity({
                          userMessage: confirmed
                            ? "Confirmed sticky grease or active issue"
                            : "Confirmed looks fine in person",
                          toolHint: "run_home_care_checkin",
                          structuredInputs: {
                            booking_id: checkinBookingId,
                            condition_status: confirmed
                              ? activeCategory === "ac_appliance"
                                ? "weak_airflow"
                                : "light_grease"
                              : activeCategory === "ac_appliance"
                                ? "cooling_great"
                                : "still_spotless",
                            human_confirmed_issue: confirmed,
                          },
                        })
                      }
                    />
                  )}
                </div>
              )}
            </div>
          ))}

          {/* Starter Prompt Chips on Fresh Open */}
          {messages.length === 1 && !inlineVerifierOpen && !inlineCheckinOpen && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {starterChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => sendToClarity({ userMessage: chip })}
                  className="px-3 py-1.5 rounded-full bg-white border border-[#E5E7EB] text-[11px] font-medium text-[#111111] hover:border-[#4F46E5] hover:text-[#4F46E5] cursor-pointer transition"
                >
                  {chip}
                </button>
              ))}
            </div>
          )}

          {/* Direct On-Site Verifier Widget (only when launched from Bookings "Verify Quote") */}
          {inlineVerifierOpen && (
            <div className="rounded-2xl bg-white border border-[#E5E7EB] p-3.5 space-y-3">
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
                    }}
                    className="w-full rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] px-2.5 py-2 text-[11px] text-[#111111]"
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
                    className="w-full rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] px-2.5 py-2 text-xs text-[#111111]"
                  />
                </div>
              </div>

              {(() => {
                const activeRc =
                  RATE_CARDS.find((r) => r.id === addonId) ?? RATE_CARDS[0];
                return (
                  <div className="space-y-2">
                    {[
                      {
                        q: activeRc.diagnostic_questions[0]?.prompt,
                        val: cooledInitially,
                        set: setCooledInitially,
                      },
                      {
                        q: activeRc.diagnostic_questions[1]?.prompt,
                        val: psiGaugeShown,
                        set: setPsiGaugeShown,
                      },
                    ].map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 bg-[#F5F5F7] rounded-xl px-3 py-2"
                      >
                        <span className="text-[11px] text-[#111111] font-medium">
                          {item.q}
                        </span>
                        <div className="flex gap-1 shrink-0">
                          {[true, false].map((v) => (
                            <button
                              key={String(v)}
                              type="button"
                              onClick={() => item.set(v)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                                item.val === v
                                  ? "bg-[#111111] text-white border-[#111111]"
                                  : "bg-white text-[#52525B] border-[#E5E7EB]"
                              }`}
                            >
                              {v ? "Yes" : "No"}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}

              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  sendToClarity({
                    userMessage: `Verify ₹${quotedExtraInput || 3500} quote for ${addonId}`,
                    toolHint: "verify_onsite_quote",
                    structuredInputs: {
                      addon_id: addonId,
                      quoted_amount: Number(quotedExtraInput) || 3500,
                      cooled_initially: cooledInitially,
                      psi_gauge_shown: psiGaugeShown,
                    },
                  })
                }
                className="w-full py-2.5 rounded-xl bg-[#4F46E5] text-white text-xs font-semibold hover:bg-[#4338CA] cursor-pointer"
              >
                Verify Rate Card &amp; Proof
              </button>
            </div>
          )}

          {/* Direct 5-Second Health Check Chips (only when launched from Check-In CTA) */}
          {inlineCheckinOpen && (
            <div className="grid grid-cols-3 gap-1.5">
              {(activeCategory === "ac_appliance"
                ? [
                    { label: "Cooling great", cond: "cooling_great" as const },
                    { label: "Weak airflow", cond: "weak_airflow" as const },
                    { label: "Water dripping", cond: "water_dripping" as const },
                  ]
                : [
                    { label: "Still spotless", cond: "still_spotless" as const },
                    { label: "Light grease", cond: "light_grease" as const },
                    { label: "Heavy buildup", cond: "heavy_buildup" as const },
                  ]
              ).map((opt) => (
                <button
                  key={opt.cond}
                  type="button"
                  onClick={() =>
                    sendToClarity({
                      userMessage: opt.label,
                      toolHint: "run_home_care_checkin",
                      structuredInputs: {
                        booking_id: checkinBookingId,
                        condition_status: opt.cond,
                      },
                    })
                  }
                  className="p-2.5 rounded-xl bg-white border border-[#E5E7EB] text-[11px] font-semibold text-[#111111] hover:border-[#0D9488] cursor-pointer"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-[#52525B] bg-white border border-[#E5E7EB] rounded-2xl px-3.5 py-2.5 w-fit">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4F46E5]" />
              <span>Checking details...</span>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Pending Media Attachment Preview */}
        {attachments.length > 0 && (
          <div className="px-3 py-2 border-t border-[#E5E7EB] bg-[#F5F5F7] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <img
                src={attachments[0].dataUrl}
                alt="Attachment preview"
                className="w-10 h-10 rounded-lg object-cover border border-[#E5E7EB]"
              />
              <div className="text-[11px] min-w-0">
                <p className="font-semibold text-[#111111] truncate">
                  {attachments.length > 1
                    ? `Video (${attachments.length} frames ready)`
                    : "Photo ready for inspection"}
                </p>
                <p className="text-[#52525B] truncate">
                  Add a note or tap Send
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Remove attachment"
              onClick={() => setAttachments([])}
              className="p-1.5 rounded-lg text-[#52525B] hover:bg-white cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Multimodal Input Bar (Language + Photo/Video + Voice + Text) */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendToClarity({ userMessage: textInput });
          }}
          className="border-t border-[#E5E7EB] bg-white px-3 py-2.5 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-1 text-[10px] text-[#52525B]">
              <Languages className="w-3 h-3 text-[#4F46E5]" />
              <select
                aria-label="Voice input language"
                value={voiceLang}
                onChange={(e) => setVoiceLang(e.target.value)}
                className="bg-transparent font-medium text-[10px] text-[#111111] focus:outline-none cursor-pointer"
              >
                {INDIAN_VOICE_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
            {voiceNote && (
              <p className="text-[10px] text-[#4F46E5] truncate">{voiceNote}</p>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              onChange={handleMediaUpload}
              className="hidden"
            />
            <button
              type="button"
              aria-label="Upload photo or video"
              title="Upload photo or video"
              onClick={() => fileInputRef.current?.click()}
              className="p-2 rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] text-[#111111] hover:bg-[#E5E7EB]/60 cursor-pointer shrink-0 flex items-center gap-0.5"
            >
              <Camera className="w-4 h-4" />
              <Video className="w-3 h-3 text-[#52525B]" />
            </button>

            <button
              type="button"
              aria-label={listening ? "Stop voice input" : "Start voice input"}
              title="Voice input"
              onClick={handleVoiceToggle}
              className={`p-2 rounded-xl border cursor-pointer shrink-0 transition ${
                listening
                  ? "bg-red-50 border-red-300 text-red-600 animate-pulse"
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
              placeholder="Ask anything, e.g. 'I want to book AC service'..."
              className="flex-1 rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] px-3 py-2 text-xs text-[#111111] placeholder:text-[#71717A] focus:outline-none focus:border-[#4F46E5]"
            />

            <button
              type="submit"
              disabled={loading || (!textInput.trim() && attachments.length === 0)}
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
