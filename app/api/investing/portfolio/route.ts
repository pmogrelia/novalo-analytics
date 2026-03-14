import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getPortfolioSummary } from '@/lib/dal/investing'

// GET /api/investing/portfolio - Get portfolio summary
export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    
    const portfolio = await getPortfolioSummary(user.id)
    
    return NextResponse.json({ data: portfolio })
  } catch (error) {
    console.error('Error fetching portfolio:', error)
    return NextResponse.json({ error: 'Failed to fetch portfolio' }, { status: 500 })
  }
}
