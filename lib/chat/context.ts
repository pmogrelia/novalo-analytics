// ============================================
// Chat Context Pack Builders
// Every chat request assembles a context pack,
// grounded in state + recent conversations.
// ============================================

import { createClient } from '@/lib/supabase/server'
import { getSupabaseAdmin } from '@/lib/supabase/admin'
import { getCachedQuotesOnly } from '@/lib/market-data/cache'

// ============================================
// READING CONTEXT
// ============================================

export async function buildReadingContext(userId: string, sessionId?: string) {
  const supabase = await createClient()

  // Active book
  const { data: book } = await supabase
    .from('books')
    .select('id, title, author, total_words, current_position, status')
    .eq('user_id', userId)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(1)
    .single()

  // Today's or specific session
  let session = null
  if (sessionId) {
    const { data } = await supabase
      .from('learning_sessions')
      .select('*')
      .eq('id', sessionId)
      .eq('user_id', userId)
      .single()
    session = data
  } else {
    const today = new Date().toISOString().split('T')[0]
    const { data } = await supabase
      .from('learning_sessions')
      .select('*')
      .eq('user_id', userId)
      .eq('session_date', today)
      .single()
    session = data
  }

  // Recent concepts (last 5)
  const { data: recentSessions } = await supabase
    .from('learning_sessions')
    .select('concept_name, session_date')
    .eq('user_id', userId)
    .order('session_date', { ascending: false })
    .limit(5)

  // Recent conversations
  const { data: conversations } = await supabase
    .from('conversations')
    .select('messages, updated_at')
    .eq('user_id', userId)
    .eq('engine', 'cognitive')
    .order('updated_at', { ascending: false })
    .limit(3)

  return {
    book,
    session,
    recentConcepts: (recentSessions || []).map(s => s.concept_name),
    recentConversations: conversations || [],
  }
}

/**
 * Format reading context into a system prompt context string.
 */
export function formatReadingContext(ctx: Awaited<ReturnType<typeof buildReadingContext>>): Record<string, string> {
  const context: Record<string, string> = {}

  if (ctx.book) {
    context.bookTitle = ctx.book.title
  }

  if (ctx.session) {
    context.bookContent = ctx.session.content_slice?.slice(0, 3000) || ''
    const challenges = ctx.session.challenges as { explain?: { question: string }; apply?: { question: string }; counter?: { question: string } } | null
    if (challenges) {
      context.bookContent += `\n\nToday's challenges:\n- Explain: ${challenges.explain?.question || ''}\n- Apply: ${challenges.apply?.question || ''}\n- Counter: ${challenges.counter?.question || ''}`
    }
  }

  if (ctx.recentConcepts.length > 0) {
    context.bookContent = (context.bookContent || '') + `\n\nPreviously covered: ${ctx.recentConcepts.join(', ')}`
  }

  return context
}

// ============================================
// INVESTING CONTEXT
// ============================================

export async function buildInvestingContext(userId: string, topic?: string) {
  const supabase = await createClient()

  // Holdings
  const holdingsQuery = supabase
    .from('holdings')
    .select('*')
    .eq('user_id', userId)
  if (topic) holdingsQuery.eq('symbol', topic.toUpperCase())

  const { data: holdings } = await holdingsQuery

  // Theses
  const thesesQuery = supabase
    .from('theses')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'active')
  if (topic) thesesQuery.eq('symbol', topic.toUpperCase())

  const { data: theses } = await thesesQuery

  // Cached quotes
  const symbols = [
    ...new Set([
      ...(holdings || []).map(h => h.symbol),
      ...(theses || []).map(t => t.symbol),
    ]),
  ]
  const quotesData = await getCachedQuotesOnly(symbols)

  // Latest briefing
  const { data: briefing } = await supabase
    .from('investment_briefings')
    .select('*')
    .eq('user_id', userId)
    .order('briefing_date', { ascending: false })
    .limit(1)
    .single()

  // Recent conversations (topic-threaded)
  const convQuery = supabase
    .from('conversations')
    .select('messages, topic, updated_at')
    .eq('user_id', userId)
    .eq('engine', 'investment')
    .order('updated_at', { ascending: false })
    .limit(5)
  if (topic) convQuery.eq('topic', topic.toUpperCase())

  const { data: conversations } = await convQuery

  return {
    holdings: holdings || [],
    theses: theses || [],
    quotes: quotesData,
    latestBriefing: briefing,
    recentConversations: conversations || [],
    topic,
  }
}

/**
 * Format investing context into system prompt strings.
 */
export function formatInvestingContext(ctx: Awaited<ReturnType<typeof buildInvestingContext>>): Record<string, string> {
  const context: Record<string, string> = {}

  if (ctx.holdings.length > 0) {
    context.holdings = ctx.holdings
      .map(h => {
        const q = ctx.quotes.quotes.find(q => q.symbol === h.symbol)
        return `${h.symbol}: ${h.shares} shares @ $${h.cost_basis || 'N/A'}${q ? ` (now $${q.price.toFixed(2)}, ${q.change_percent >= 0 ? '+' : ''}${q.change_percent.toFixed(1)}%)` : ''}`
      })
      .join('\n')
  }

  if (ctx.theses.length > 0) {
    context.theses = ctx.theses
      .map(t => `${t.symbol}: ${t.thesis}`)
      .join('\n\n')
  }

  if (ctx.latestBriefing) {
    context.holdings = (context.holdings || '') + `\n\nLatest briefing (${ctx.latestBriefing.briefing_date}): ${ctx.latestBriefing.analysis?.slice(0, 500) || ''}`
  }

  return context
}

// ============================================
// FITNESS CONTEXT
// ============================================

export async function buildFitnessContext(userId: string) {
  const supabase = await createClient()

  // Active goals
  const { data: goals } = await supabase
    .from('fitness_goals')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'active')

  // Last 14 days of logs
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - 14)
  const { data: logs } = await supabase
    .from('fitness_logs')
    .select('*')
    .eq('user_id', userId)
    .gte('log_date', startDate.toISOString().split('T')[0])
    .order('log_date', { ascending: false })

  // Latest status
  const { data: status } = await supabase
    .from('fitness_status')
    .select('*')
    .eq('user_id', userId)
    .order('status_date', { ascending: false })
    .limit(1)
    .single()

  // Recent conversations
  const { data: conversations } = await supabase
    .from('conversations')
    .select('messages, updated_at')
    .eq('user_id', userId)
    .eq('engine', 'fitness')
    .order('updated_at', { ascending: false })
    .limit(3)

  return {
    goals: goals || [],
    recentLogs: logs || [],
    latestStatus: status,
    recentConversations: conversations || [],
  }
}

/**
 * Format fitness context into system prompt strings.
 */
export function formatFitnessContext(ctx: Awaited<ReturnType<typeof buildFitnessContext>>): Record<string, string> {
  const context: Record<string, string> = {}

  if (ctx.goals.length > 0) {
    context.goals = ctx.goals
      .map(g => `${g.category}: ${g.metric} → ${g.target_value} ${g.target_unit}${g.deadline ? ` by ${g.deadline}` : ''}`)
      .join('\n')
  }

  if (ctx.recentLogs.length > 0) {
    const workouts = ctx.recentLogs.filter(l => l.log_type === 'workout')
    const nutrition = ctx.recentLogs.filter(l => l.log_type === 'nutrition')
    const parts: string[] = []
    if (workouts.length > 0) parts.push(`Workouts (${workouts.length} in 14d)`)
    if (nutrition.length > 0) parts.push(`Nutrition logged: ${nutrition.length} days`)
    context.recentLogs = parts.join('\n')
  }

  if (ctx.latestStatus) {
    const actions = ctx.latestStatus.today_actions as string[] | null
    if (actions && actions.length > 0) {
      context.recentLogs = (context.recentLogs || '') + `\n\nToday's focus: ${actions.join(', ')}`
    }
  }

  return context
}
