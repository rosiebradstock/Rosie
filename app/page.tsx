import { headers } from 'next/headers'
import { supabase } from '@/lib/supabase'
import PollClient from './PollClient'

async function getInitialData(ip: string) {
  const [existingRes, allVotesRes] = await Promise.all([
    supabase.from('votes').select('option').eq('ip_address', ip).maybeSingle(),
    supabase.from('votes').select('option'),
  ])

  const counts: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 }
  for (const row of allVotesRes.data ?? []) {
    counts[row.option] = (counts[row.option] ?? 0) + 1
  }

  return {
    alreadyVoted: !!existingRes.data,
    votedOption: existingRes.data?.option ?? null,
    votes: counts,
  }
}

export default async function Home() {
  const headersList = await headers()
  const ip =
    headersList.get('x-forwarded-for')?.split(',')[0].trim() ?? '127.0.0.1'

  const { alreadyVoted, votedOption, votes } = await getInitialData(ip)

  return (
    <PollClient
      initialHasVoted={alreadyVoted}
      initialVotedOption={votedOption}
      initialVotes={votes}
    />
  )
}
