import { NextResponse } from "next/server";
import { runClarityAgent } from "@/lib/agent";
import type { ClarityAgentRequest } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Partial<ClarityAgentRequest>;

    const payload: ClarityAgentRequest = {
      current_screen: body.current_screen ?? "home",
      active_category: body.active_category ?? "ac_appliance",
      city: body.city ?? "Bengaluru",
      user_message: typeof body.user_message === "string" ? body.user_message : "",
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
