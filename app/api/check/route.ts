import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

function getIP(req: NextRequest): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? '127.0.0.1'
}

export async function GET(req: NextRequest) {
  const ip = getIP(req)

  const { data: existing } = await supabase
    .from('votes')
    .select('option')
    .eq('ip_address', ip)
    .maybeSingle()

  const { data: allVotes } = await supabase.from('votes').select('option')

  const counts: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 }
  for (const row of allVotes ?? []) {
    counts[row.option] = (counts[row.option] ?? 0) + 1
  }

  return NextResponse.json({
    alreadyVoted: !!existing,
    votedOption: existing?.option ?? null,
    votes: counts,
  })
}
