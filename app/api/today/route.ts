// ============================================
// GET /api/today
// Unified "Today" aggregator for Home page.
// Returns mind/body/money sections + cross-engine flags.
// ============================================

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { TodayResponse } from '@/lib/engines/types'

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const today = new Date().toISOString().split('T')[0]
    const flags: string[] = []

    // --- MIND ---
    const { data: session } = await supabase
      .from('learning_sessions')
      .select('concept_name, status, today_actions, summary')
      .eq('user_id', user.id)
      .eq('session_date', today)
      .single()

    const { data: activeBook } = await supabase
      .from('books')
      .select('title')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .limit(1)
      .single()

    const mind = session
      ? {
          title: `${session.concept_name}${activeBook ? ` — ${activeBook.title}` : ''}`,
          today_actions: (session.today_actions as string[]) || [],
          link: '/app/reading',
          status: session.status,
        }
      : activeBook
        ? { title: 'No session generated yet', today_actions: ['Waiting for daily generation'], link: '/app/reading' }
        : null

    // --- BODY ---
    const { data: fitnessStatus } = await supabase
      .from('fitness_status')
      .select('analysis, today_actions, flags, status_date')
      .eq('user_id', user.id)
      .order('status_date', { ascending: false })
      .limit(1)
      .single()

    const body = fitnessStatus
      ? {
          title: 'Daily Status',
          today_actions: (fitnessStatus.today_actions as string[]) || [],
          link: '/app/fitness',
          meta: { flags: fitnessStatus.flags },
        }
      : null

    // Check missing fitness logs for cross-engine flags
    const { data: todayLogs } = await supabase
      .from('fitness_logs')
      .select('log_type')
      .eq('user_id', user.id)
      .eq('log_date', today)

    const loggedTypes = new Set((todayLogs || []).map(l => l.log_type))

    // Check for multi-day missing streaks
    const threeDaysAgo = new Date()
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3)
    const { data: recentFoodLogs } = await supabase
      .from('fitness_logs')
      .select('log_date')
      .eq('user_id', user.id)
      .eq('log_type', 'nutrition')
      .gte('log_date', threeDaysAgo.toISOString().split('T')[0])

    if (!recentFoodLogs || recentFoodLogs.length === 0) {
      flags.push('No food logged in 3+ days — fitness insights will be limited')
    }

    // --- MONEY ---
    const { data: briefing } = await supabase
      .from('investment_briefings')
      .select('summary, today_actions, market_data, risk_flags, briefing_date')
      .eq('user_id', user.id)
      .order('briefing_date', { ascending: false })
      .limit(1)
      .single()

    let money = null
    if (briefing) {
      const md = briefing.market_data as { portfolio_change_percent?: number } | null
      const riskFlags = briefing.risk_flags as Array<{ severity: string }> | null
      const highRisks = (riskFlags || []).filter(f => f.severity === 'high').length

      money = {
        title: briefing.summary || 'Daily Briefing',
        today_actions: (briefing.today_actions as string[]) || [],
        link: '/app/investing',
        meta: {
          portfolio_change_percent: md?.portfolio_change_percent,
          high_risk_flags: highRisks,
          briefing_date: briefing.briefing_date,
        },
      }
    }

    // Add engine-specific flags to cross-engine
    if (fitnessStatus?.flags) {
      const engineFlags = fitnessStatus.flags as string[]
      flags.push(...engineFlags)
    }

    const response: TodayResponse = { mind, body, money, flags }
    return NextResponse.json(response)
  } catch (error) {
    console.error('Today API error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
