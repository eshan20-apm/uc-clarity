import { NextResponse } from "next/server";
import { runClarityAgent } from "@/lib/agent";
import { SEED_BOOKINGS } from "@/lib/seed";
import type { ClarityAgentRequest } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Partial<ClarityAgentRequest>;

    const payload: ClarityAgentRequest = {
      current_screen: body.current_screen ?? "home",
      active_category: body.active_category ?? "ac_appliance",
      city: body.city ?? "Bengaluru",
      user_message: typeof body.user_message === "string" ? body.user_message : "",
      messages: Array.isArray(body.messages) ? body.messages.slice(-10) : [],
      bookings_context:
        Array.isArray(body.bookings_context) && body.bookings_context.length > 0
          ? body.bookings_context
          : SEED_BOOKINGS.map((b) => ({
              id: b.id,
              title: b.title,
              serviceId: b.serviceId,
              category: b.category,
              status: b.status,
              completedDaysAgo: b.completedDaysAgo,
              technicianName: b.technicianName,
            })),
      media_attachments: Array.isArray(body.media_attachments)
        ? body.media_attachments.slice(0, 4)
        : [],
      active_tool_hint: body.active_tool_hint,
      structured_inputs: body.structured_inputs,
      optional_image_base64: body.optional_image_base64 ?? null,
    };

    const result = await runClarityAgent(payload);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Unable to process UC Clarity request." },
      { status: 400 }
    );
  }
}
