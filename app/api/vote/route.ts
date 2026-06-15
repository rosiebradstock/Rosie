import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

function getIP(req: NextRequest): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? '127.0.0.1'
}

async function getVoteCounts(): Promise<Record<string, number>> {
  const { data } = await supabase.from('votes').select('option')
  const counts: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 }
  for (const row of data ?? []) {
    counts[row.option] = (counts[row.option] ?? 0) + 1
  }
  return counts
}

export async function POST(req: NextRequest) {
  const ip = getIP(req)
  const { option } = await req.json()

  if (!['A', 'B', 'C', 'D'].includes(option)) {
    return NextResponse.json({ error: 'Invalid option' }, { status: 400 })
  }

  const { data: existing } = await supabase
    .from('votes')
    .select('option')
    .eq('ip_address', ip)
    .maybeSingle()

  if (existing) {
    return NextResponse.json({
      alreadyVoted: true,
      votedOption: existing.option,
      votes: await getVoteCounts(),
    })
  }

  const { error } = await supabase.from('votes').insert({ option, ip_address: ip })

  if (error) {
    // Race condition: another insert with same IP just won
    if (error.code === '23505') {
      const { data: raceRow } = await supabase
        .from('votes')
        .select('option')
        .eq('ip_address', ip)
        .maybeSingle()
      return NextResponse.json({
        alreadyVoted: true,
        votedOption: raceRow?.option ?? option,
        votes: await getVoteCounts(),
      })
    }
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({
    alreadyVoted: false,
    votedOption: option,
    votes: await getVoteCounts(),
  })
}
