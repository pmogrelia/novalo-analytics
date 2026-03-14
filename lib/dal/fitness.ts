// Fitness Data Access Layer
// CRUD operations for fitness_logs, fitness_goals

import { createClient } from '@/lib/supabase/server'
import type { Database } from '@/db/types'

type FitnessLog = Database['public']['Tables']['fitness_logs']['Row']
type InsertFitnessLog = Database['public']['Tables']['fitness_logs']['Insert']
type FitnessGoal = Database['public']['Tables']['fitness_goals']['Row']
type InsertFitnessGoal = Database['public']['Tables']['fitness_goals']['Insert']

// ============================================
// FITNESS LOGS CRUD
// ============================================

export async function getLogs(userId: string, days = 14) {
  const supabase = await createClient()
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - days)
  
  const { data, error } = await supabase
    .from('fitness_logs')
    .select('*')
    .eq('user_id', userId)
    .gte('log_date', startDate.toISOString().split('T')[0])
    .order('log_date', { ascending: false })
  
  if (error) throw error
  return data
}

export async function getLogsByType(userId: string, logType: 'workout' | 'nutrition' | 'sleep' | 'weight' | 'steps', days = 14) {
  const supabase = await createClient()
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - days)
  
  const { data, error } = await supabase
    .from('fitness_logs')
    .select('*')
    .eq('user_id', userId)
    .eq('log_type', logType)
    .gte('log_date', startDate.toISOString().split('T')[0])
    .order('log_date', { ascending: false })
  
  if (error) throw error
  return data
}

export async function getWorkouts(userId: string, days = 14) {
  return getLogsByType(userId, 'workout', days)
}

export async function getNutritionLogs(userId: string, days = 14) {
  return getLogsByType(userId, 'nutrition', days)
}

export async function createLog(userId: string, log: Omit<InsertFitnessLog, 'id' | 'user_id' | 'created_at'>) {
  const supabase = await createClient()
  
  // Check if log already exists for this date and type (upsert logic)
  const { data: existing } = await supabase
    .from('fitness_logs')
    .select('id')
    .eq('user_id', userId)
    .eq('log_date', log.log_date)
    .eq('log_type', log.log_type)
    .single()
  
  if (existing) {
    // Update existing log
    const { data, error } = await supabase
      .from('fitness_logs')
      .update({
        data: log.data,
        notes: log.notes,
      })
      .eq('id', existing.id)
      .select()
      .single()
    
    if (error) throw error
    return data
  }
  
  // Create new log
  const { data, error } = await supabase
    .from('fitness_logs')
    .insert({
      user_id: userId,
      log_date: log.log_date,
      log_type: log.log_type,
      data: log.data,
      notes: log.notes,
    })
    .select()
    .single()
  
  if (error) throw error
  return data
}

export async function deleteLog(userId: string, logId: string) {
  const supabase = await createClient()
  
  const { error } = await supabase
    .from('fitness_logs')
    .delete()
    .eq('id', logId)
    .eq('user_id', userId)
  
  if (error) throw error
  return true
}

// ============================================
// FITNESS GOALS CRUD
// ============================================

export async function getGoals(userId: string, status?: 'active' | 'achieved' | 'abandoned') {
  const supabase = await createClient()
  
  let query = supabase
    .from('fitness_goals')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  
  if (status) {
    query = query.eq('status', status)
  }
  
  const { data, error } = await query
  
  if (error) throw error
  return data
}

export async function getActiveGoals(userId: string) {
  return getGoals(userId, 'active')
}

export async function createGoal(userId: string, goal: Omit<InsertFitnessGoal, 'id' | 'user_id' | 'created_at'>) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('fitness_goals')
    .insert({
      user_id: userId,
      category: goal.category,
      metric: goal.metric,
      target_value: goal.target_value,
      target_unit: goal.target_unit,
      deadline: goal.deadline,
      status: goal.status ?? 'active',
    })
    .select()
    .single()
  
  if (error) throw error
  return data
}

export async function updateGoal(userId: string, goalId: string, updates: Partial<FitnessGoal>) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('fitness_goals')
    .update(updates)
    .eq('id', goalId)
    .eq('user_id', userId)
    .select()
    .single()
  
  if (error) throw error
  return data
}

export async function deleteGoal(userId: string, goalId: string) {
  const supabase = await createClient()
  
  const { error } = await supabase
    .from('fitness_goals')
    .delete()
    .eq('id', goalId)
    .eq('user_id', userId)
  
  if (error) throw error
  return true
}

// ============================================
// STATS CALCULATIONS
// ============================================

export async function getWeeklyStats(userId: string) {
  const logs = await getLogs(userId, 7)
  
  const workouts = logs.filter(l => l.log_type === 'workout')
  const nutritionLogs = logs.filter(l => l.log_type === 'nutrition')
  const sleepLogs = logs.filter(l => l.log_type === 'sleep')
  const stepsLogs = logs.filter(l => l.log_type === 'steps')
  
  // Calculate total workout hours
  const totalMinutes = workouts.reduce((sum, w) => {
    const data = w.data as { duration_min?: number }
    return sum + (data.duration_min || 0)
  }, 0)
  
  // Calculate average calories
  const avgCalories = nutritionLogs.length > 0
    ? Math.round(nutritionLogs.reduce((sum, n) => {
        const data = n.data as { calories?: number }
        return sum + (data.calories || 0)
      }, 0) / nutritionLogs.length)
    : 0
  
  // Calculate average protein
  const avgProtein = nutritionLogs.length > 0
    ? Math.round(nutritionLogs.reduce((sum, n) => {
        const data = n.data as { protein?: number }
        return sum + (data.protein || 0)
      }, 0) / nutritionLogs.length)
    : 0
  
  // Calculate average steps
  const avgSteps = stepsLogs.length > 0
    ? Math.round(stepsLogs.reduce((sum, s) => {
        const data = s.data as { steps?: number }
        return sum + (data.steps || 0)
      }, 0) / stepsLogs.length)
    : 0
  
  // Calculate sleep score (simplified)
  const avgSleep = sleepLogs.length > 0
    ? Math.round(sleepLogs.reduce((sum, s) => {
        const data = s.data as { hours?: number }
        return sum + (data.hours || 0)
      }, 0) / sleepLogs.length)
    : 0
  const sleepScore = Math.min(Math.round((avgSleep / 8) * 100), 100)
  
  return {
    workouts_count: workouts.length,
    total_hours: Math.round(totalMinutes / 60 * 10) / 10,
    avg_steps: avgSteps,
    sleep_score: sleepScore,
    calories_avg: avgCalories,
    protein_avg: avgProtein,
  }
}

// ============================================
// FORMAT HELPERS
// ============================================

export function formatWorkoutForFrontend(log: FitnessLog) {
  const data = log.data as {
    duration_min?: number
    exercises?: Array<{
      id: string
      name: string
      sets: number | Array<{ reps: number; weight?: number }>
      reps?: number
      weight?: number
    }>
  }

  // Normalize exercises: convert old flat format to per-set array format
  const exercises = (data.exercises || []).map(ex => {
    if (typeof ex.sets === 'number') {
      // Old format: { sets: 3, reps: 10, weight: 45 } -> per-set array
      return {
        id: ex.id,
        name: ex.name,
        sets: Array.from({ length: ex.sets }, () => ({
          reps: ex.reps ?? 0,
          weight: ex.weight,
        })),
      }
    }
    // New format: sets is already an array
    return { id: ex.id, name: ex.name, sets: ex.sets }
  })
  
  return {
    id: log.id,
    user_id: log.user_id,
    date: log.log_date,
    duration_min: data.duration_min || 0,
    exercises,
    notes: log.notes,
  }
}

export function formatNutritionForFrontend(log: FitnessLog) {
  const data = log.data as {
    calories?: number
    protein?: number
    carbs?: number
    fats?: number
  }
  
  return {
    id: log.id,
    user_id: log.user_id,
    date: log.log_date,
    calories: data.calories || 0,
    protein: data.protein || 0,
    carbs: data.carbs,
    fats: data.fats,
  }
}
