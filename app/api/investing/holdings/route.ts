import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getHoldings, createHolding, formatHoldingForFrontend } from '@/lib/dal/investing'

// GET /api/investing/holdings - Get all holdings
export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    
    const holdings = await getHoldings(user.id)
    const formatted = holdings.map((h, i) => formatHoldingForFrontend(h, i))
    
    return NextResponse.json({ data: formatted })
  } catch (error) {
    console.error('Error fetching holdings:', error)
    return NextResponse.json({ error: 'Failed to fetch holdings' }, { status: 500 })
  }
}

// POST /api/investing/holdings - Add a holding
export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    
    const body = await request.json()
    const { symbol, shares, cost_basis, notes } = body
    
    if (!symbol || !shares) {
      return NextResponse.json({ error: 'Symbol and shares are required' }, { status: 400 })
    }
    
    const holding = await createHolding(user.id, {
      symbol: symbol.toUpperCase(),
      shares,
      cost_basis: cost_basis || null,
      notes: notes || null,
    })
    
    return NextResponse.json({ data: formatHoldingForFrontend(holding, 0) }, { status: 201 })
  } catch (error) {
    console.error('Error creating holding:', error)
    return NextResponse.json({ error: 'Failed to add holding' }, { status: 500 })
  }
}
