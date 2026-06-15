import { headers } from "next/headers";
import { supabase } from "@/lib/supabase";
import PollClient from "@/components/PollClient";

const POLL = {
  question: "What is your favourite season?",
  options: [
    { key: "A", label: "Spring" },
    { key: "B", label: "Summer" },
    { key: "C", label: "Autumn" },
    { key: "D", label: "Winter" },
  ],
};

async function getInitialData(ip: string) {
  const [votesRes, existingRes] = await Promise.all([
    supabase.from("votes").select("option"),
    supabase
      .from("votes")
      .select("option")
      .eq("ip_address", ip)
      .maybeSingle(),
  ]);

  const votes = votesRes.data ?? [];
  const counts: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };
  for (const v of votes) counts[v.option] = (counts[v.option] ?? 0) + 1;

  return {
    counts,
    hasVoted: !!existingRes.data,
    votedOption: existingRes.data?.option ?? null,
  };
}

export default async function Home() {
  const headersList = await headers();
  const ip =
    headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

  const { counts, hasVoted, votedOption } = await getInitialData(ip);

  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <PollClient
        poll={POLL}
        initialCounts={counts}
        initialHasVoted={hasVoted}
        initialVotedOption={votedOption}
      />
    </main>
  );
}
