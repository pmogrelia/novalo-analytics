import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const latest = searchParams.get('latest')

    let query = supabase
      .from('investment_briefings')
      .select('*')
      .eq('user_id', user.id)
      .order('briefing_date', { ascending: false })

    if (latest === 'true') {
      query = query.limit(1)
    } else {
      query = query.limit(30)
    }

    const { data, error } = await query
    if (error) throw error

    if (latest === 'true') {
      return NextResponse.json(data?.[0] || null)
    }
    return NextResponse.json(data)
  } catch (error) {
    console.error('Briefings GET error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
