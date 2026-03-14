import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getWeeklyStats } from '@/lib/dal/fitness'

// GET /api/fitness/stats - Get weekly stats
export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    
    const stats = await getWeeklyStats(user.id)
    
    return NextResponse.json({ data: stats })
  } catch (error) {
    console.error('Error fetching stats:', error)
    return NextResponse.json({ error: 'Failed to fetch stats' }, { status: 500 })
  }
}
