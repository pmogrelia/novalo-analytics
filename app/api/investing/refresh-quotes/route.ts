import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getQuotes } from '@/lib/market-data/cache'

export async function POST() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    // Get user's symbols from holdings + theses
    const [{ data: holdings }, { data: theses }] = await Promise.all([
      supabase.from('holdings').select('symbol').eq('user_id', user.id),
      supabase.from('theses').select('symbol').eq('user_id', user.id).eq('status', 'active'),
    ])

    const symbols = [
      ...new Set([
        ...(holdings || []).map(h => h.symbol),
        ...(theses || []).map(t => t.symbol),
      ]),
    ]

    if (symbols.length === 0) {
      return NextResponse.json({ quotes: [], cached_at: new Date().toISOString(), is_fresh: true })
    }

    // Force refresh
    const result = await getQuotes(symbols, true)
    return NextResponse.json(result)
  } catch (error) {
    console.error('Refresh quotes error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
