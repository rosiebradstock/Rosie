import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

  const { option } = await req.json();

  if (!["A", "B", "C", "D"].includes(option)) {
    return NextResponse.json({ error: "Invalid option" }, { status: 400 });
  }

  // Check for duplicate
  const { data: existing } = await supabase
    .from("votes")
    .select("id")
    .eq("ip_address", ip)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ error: "Already voted" }, { status: 409 });
  }

  const { error } = await supabase
    .from("votes")
    .insert({ option, ip_address: ip });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
