'use client'

import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'

const POLL_QUESTION = 'What is your favourite season?'

const OPTIONS: { key: string; label: string; color: string }[] = [
  { key: 'A', label: 'Spring', color: 'bg-emerald-400' },
  { key: 'B', label: 'Summer', color: 'bg-amber-400' },
  { key: 'C', label: 'Autumn', color: 'bg-orange-500' },
  { key: 'D', label: 'Winter', color: 'bg-sky-400' },
]

interface Props {
  initialHasVoted: boolean
  initialVotedOption: string | null
  initialVotes: Record<string, number>
}

export default function PollClient({ initialHasVoted, initialVotedOption, initialVotes }: Props) {
  const [hasVoted, setHasVoted] = useState(initialHasVoted)
  const [votedOption, setVotedOption] = useState<string | null>(initialVotedOption)
  const [votes, setVotes] = useState<Record<string, number>>(initialVotes)
  const [submitting, setSubmitting] = useState(false)
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)

  const total = Object.values(votes).reduce((s, n) => s + n, 0)

  useEffect(() => {
    const channel = supabase
      .channel('votes-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'votes' },
        (payload) => {
          const option = (payload.new as { option: string }).option
          setVotes((prev) => ({
            ...prev,
            [option]: (prev[option] ?? 0) + 1,
          }))
        }
      )
      .subscribe()

    channelRef.current = channel

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  async function handleVote(option: string) {
    if (hasVoted || submitting) return
    setSubmitting(true)

    const res = await fetch('/api/vote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ option }),
    })

    const data = await res.json()
    setVotes(data.votes)
    setVotedOption(data.votedOption)
    setHasVoted(true)
    setSubmitting(false)
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-md w-full max-w-lg p-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-3">
          Team Poll
        </p>
        <h1 className="text-2xl font-bold text-gray-800 mb-8">{POLL_QUESTION}</h1>

        {!hasVoted ? (
          <div className="space-y-3">
            {OPTIONS.map((opt) => (
              <button
                key={opt.key}
                onClick={() => handleVote(opt.key)}
                disabled={submitting}
                className="w-full flex items-center gap-4 px-5 py-4 rounded-xl border-2 border-gray-100 hover:border-gray-300 hover:bg-gray-50 transition-all duration-150 text-left group disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-100 group-hover:bg-gray-200 flex items-center justify-center text-sm font-semibold text-gray-500 transition-colors">
                  {opt.key}
                </span>
                <span className="text-gray-800 font-medium">{opt.label}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-5">
            {OPTIONS.map((opt) => {
              const count = votes[opt.key] ?? 0
              const pct = total > 0 ? Math.round((count / total) * 100) : 0
              const isYours = votedOption === opt.key

              return (
                <div key={opt.key}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="flex items-center gap-2 text-sm font-medium text-gray-700">
                      {isYours && (
                        <span className="text-xs bg-gray-800 text-white px-1.5 py-0.5 rounded font-semibold">
                          Your vote
                        </span>
                      )}
                      <span className="text-gray-400 font-semibold">{opt.key}.</span>
                      {opt.label}
                    </span>
                    <span className="text-sm text-gray-500">
                      {count} {count === 1 ? 'vote' : 'votes'} · {pct}%
                    </span>
                  </div>
                  <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${opt.color} rounded-full transition-all duration-700 ease-out`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}

            <p className="text-xs text-gray-400 pt-2 text-right">
              {total} {total === 1 ? 'response' : 'responses'} total · updates live
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
