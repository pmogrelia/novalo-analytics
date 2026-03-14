import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getWorkouts, createLog, formatWorkoutForFrontend } from '@/lib/dal/fitness'

// GET /api/fitness/workouts - Get recent workouts
export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    
    const workouts = await getWorkouts(user.id, 30)
    const formatted = workouts.map(formatWorkoutForFrontend)
    
    return NextResponse.json({ data: formatted })
  } catch (error) {
    console.error('Error fetching workouts:', error)
    return NextResponse.json({ error: 'Failed to fetch workouts' }, { status: 500 })
  }
}

// POST /api/fitness/workouts - Log a workout
export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    
    const body = await request.json()
    const { duration_min, exercises, notes, date } = body
    
    if (!duration_min || !exercises || exercises.length === 0) {
      return NextResponse.json({ error: 'Duration and exercises are required' }, { status: 400 })
    }
    
    const log = await createLog(user.id, {
      log_date: date || new Date().toISOString().split('T')[0],
      log_type: 'workout',
      data: {
        duration_min,
        exercises,
      },
      notes: notes || null,
    })
    
    return NextResponse.json({ data: formatWorkoutForFrontend(log) }, { status: 201 })
  } catch (error) {
    console.error('Error creating workout:', error)
    return NextResponse.json({ error: 'Failed to log workout' }, { status: 500 })
  }
}
