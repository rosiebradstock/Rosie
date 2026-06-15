"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Option = { key: string; label: string };

type Poll = {
  question: string;
  options: Option[];
};

type Props = {
  poll: Poll;
  initialCounts: Record<string, number>;
  initialHasVoted: boolean;
  initialVotedOption: string | null;
};

const OPTION_COLORS: Record<string, string> = {
  A: "bg-emerald-500",
  B: "bg-sky-500",
  C: "bg-amber-500",
  D: "bg-violet-500",
};

const OPTION_HOVER: Record<string, string> = {
  A: "hover:bg-emerald-50 hover:border-emerald-400 hover:text-emerald-700",
  B: "hover:bg-sky-50 hover:border-sky-400 hover:text-sky-700",
  C: "hover:bg-amber-50 hover:border-amber-400 hover:text-amber-700",
  D: "hover:bg-violet-50 hover:border-violet-400 hover:text-violet-700",
};

const OPTION_SELECTED: Record<string, string> = {
  A: "bg-emerald-50 border-emerald-400 text-emerald-700",
  B: "bg-sky-50 border-sky-400 text-sky-700",
  C: "bg-amber-50 border-amber-400 text-amber-700",
  D: "bg-violet-50 border-violet-400 text-violet-700",
};

export default function PollClient({
  poll,
  initialCounts,
  initialHasVoted,
  initialVotedOption,
}: Props) {
  const [counts, setCounts] = useState(initialCounts);
  const [hasVoted, setHasVoted] = useState(initialHasVoted);
  const [votedOption, setVotedOption] = useState<string | null>(
    initialVotedOption
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const channel = supabase
      .channel("votes-realtime")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "votes" },
        (payload) => {
          const option = (payload.new as { option: string }).option;
          setCounts((prev) => ({
            ...prev,
            [option]: (prev[option] ?? 0) + 1,
          }));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  async function handleVote(option: string) {
    if (hasVoted || submitting) return;
    setSubmitting(true);
    setError(null);

    const res = await fetch("/api/vote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ option }),
    });

    if (res.ok) {
      setVotedOption(option);
      setHasVoted(true);
      // Realtime will handle count update; optimistically update too
      setCounts((prev) => ({ ...prev, [option]: (prev[option] ?? 0) + 1 }));
    } else if (res.status === 409) {
      setHasVoted(true);
    } else {
      setError("Something went wrong. Please try again.");
    }

    setSubmitting(false);
  }

  return (
    <div className="w-full max-w-lg bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
      {/* Header */}
      <div className="mb-8">
        <span className="text-xs font-semibold uppercase tracking-widest text-gray-400">
          Team Poll
        </span>
        <h1 className="mt-2 text-2xl font-bold text-gray-900 leading-snug">
          {poll.question}
        </h1>
      </div>

      {!hasVoted ? (
        /* Voting view */
        <div className="space-y-3">
          {poll.options.map((opt) => (
            <button
              key={opt.key}
              onClick={() => handleVote(opt.key)}
              disabled={submitting}
              className={`w-full flex items-center gap-4 px-5 py-4 rounded-xl border-2 border-gray-200 text-gray-700 font-medium transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed ${
                OPTION_HOVER[opt.key]
              }`}
            >
              <span className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-sm font-bold text-gray-500">
                {opt.key}
              </span>
              <span className="text-left">{opt.label}</span>
            </button>
          ))}

          {error && (
            <p className="text-sm text-red-500 text-center pt-2">{error}</p>
          )}
        </div>
      ) : (
        /* Results view */
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-gray-500">
              {total} {total === 1 ? "vote" : "votes"} total
            </p>
            <span className="text-xs bg-gray-100 text-gray-500 px-3 py-1 rounded-full">
              Live results
            </span>
          </div>

          {poll.options.map((opt) => {
            const count = counts[opt.key] ?? 0;
            const pct = total > 0 ? Math.round((count / total) * 100) : 0;
            const isChosen = votedOption === opt.key;

            return (
              <div key={opt.key}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white ${OPTION_COLORS[opt.key]}`}
                    >
                      {opt.key}
                    </span>
                    <span
                      className={`text-sm font-medium ${isChosen ? "text-gray-900" : "text-gray-600"}`}
                    >
                      {opt.label}
                      {isChosen && (
                        <span className="ml-2 text-xs text-gray-400">
                          (your vote)
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-semibold text-gray-700">
                      {pct}%
                    </span>
                    <span className="text-xs text-gray-400 ml-1">
                      ({count})
                    </span>
                  </div>
                </div>

                <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ease-out ${OPTION_COLORS[opt.key]} ${isChosen ? "opacity-100" : "opacity-60"}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}

          {votedOption && (
            <p className="text-xs text-center text-gray-400 pt-4 border-t border-gray-100">
              Thanks for voting! Results update in real time.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
