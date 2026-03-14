import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getNutritionLogs, createLog, formatNutritionForFrontend } from '@/lib/dal/fitness'

// GET /api/fitness/nutrition - Get recent nutrition logs
export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    
    const logs = await getNutritionLogs(user.id, 30)
    const formatted = logs.map(formatNutritionForFrontend)
    
    return NextResponse.json({ data: formatted })
  } catch (error) {
    console.error('Error fetching nutrition logs:', error)
    return NextResponse.json({ error: 'Failed to fetch nutrition logs' }, { status: 500 })
  }
}

// POST /api/fitness/nutrition - Log nutrition
export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    
    const body = await request.json()
    const { calories, protein, carbs, fats, date } = body
    
    if (!calories || !protein) {
      return NextResponse.json({ error: 'Calories and protein are required' }, { status: 400 })
    }
    
    const log = await createLog(user.id, {
      log_date: date || new Date().toISOString().split('T')[0],
      log_type: 'nutrition',
      data: {
        calories,
        protein,
        carbs: carbs || null,
        fats: fats || null,
      },
      notes: null,
    })
    
    return NextResponse.json({ data: formatNutritionForFrontend(log) }, { status: 201 })
  } catch (error) {
    console.error('Error creating nutrition log:', error)
    return NextResponse.json({ error: 'Failed to log nutrition' }, { status: 500 })
  }
}
