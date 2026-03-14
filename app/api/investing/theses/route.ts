import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data, error } = await supabase
      .from('theses')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (error) throw error
    return NextResponse.json(data)
  } catch (error) {
    console.error('Theses GET error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await request.json()
    const { symbol, thesis, entry_reasons, risk_factors, exit_criteria, status } = body

    if (!symbol || !thesis) {
      return NextResponse.json({ error: 'symbol and thesis are required' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('theses')
      .insert({
        user_id: user.id,
        symbol: symbol.toUpperCase(),
        thesis,
        entry_reasons: entry_reasons || null,
        risk_factors: risk_factors || null,
        exit_criteria: exit_criteria || null,
        status: status || 'active',
      })
      .select()
      .single()

    if (error) throw error
    return NextResponse.json(data, { status: 201 })
  } catch (error) {
    console.error('Theses POST error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
