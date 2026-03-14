// ============================================
// Inngest Functions - Real Implementations
// Three daily generation jobs + missing inputs check
// ============================================

import { inngest } from './client'
import { getSupabaseAdmin } from '@/lib/supabase/admin'
import { chatJSON } from '@/lib/claude'
import { refreshQuotes } from '@/lib/market-data/cache'
import type {
  FitnessStatusOutputV1,
  RiskFlag,
} from '@/lib/engines/types'
import type { Json } from '@/db/types'

// ============================================
// HELPER: Extract content slice from book
// ============================================
function extractSlice(content: string, position: number, wordsPerDay: number): { slice: string; newPosition: number } {
  const words = content.split(/\s+/)
  const start = Math.min(position, words.length)
  const end = Math.min(start + wordsPerDay, words.length)
  const slice = words.slice(start, end).join(' ')
  return { slice, newPosition: end }
}

// ============================================
// DAILY READING SUMMARY (6 AM)
// ============================================
export const dailyReadingSummary = inngest.createFunction(
  {
    id: 'daily-reading-summary',
    name: 'Generate Daily Reading Summary',
  },
  { cron: '0 6 * * *' },
  async ({ step, logger }) => {
    logger.info('Starting daily reading summary generation')

    const supabase = getSupabaseAdmin()

    // Get all users
    const users = await step.run('get-users', async () => {
      const { data, error } = await supabase.from('users').select('id, email')
      if (error) throw error
      return data || []
    })

    let processed = 0

    for (const user of users) {
      const result = await step.run(`reading-${user.id}`, async () => {
        // 1. Get active book
        const { data: book, error: bookErr } = await supabase
          .from('books')
          .select('*')
          .eq('user_id', user.id)
          .eq('status', 'active')
          .order('created_at', { ascending: false })
          .limit(1)
          .single()

        if (bookErr || !book) {
          return { status: 'no_active_book' }
        }

        // Check if we already have a session for today
        const today = new Date().toISOString().split('T')[0]
        const { data: existingSession } = await supabase
          .from('learning_sessions')
          .select('id')
          .eq('user_id', user.id)
          .eq('session_date', today)
          .single()

        if (existingSession) {
          return { status: 'already_generated' }
        }

        // 2. Extract content slice
        const pace = book.pace_words_per_day ?? 2000
        const { slice, newPosition } = extractSlice(
          book.content,
          book.current_position,
          pace
        )

        if (!slice.trim()) {
          // Book is finished
          await supabase
            .from('books')
            .update({ status: 'completed' })
            .eq('id', book.id)
          return { status: 'book_completed' }
        }

        // 3. Get recent concepts for context
        const { data: recentSessions } = await supabase
          .from('learning_sessions')
          .select('concept_name')
          .eq('user_id', user.id)
          .eq('book_id', book.id)
          .order('session_date', { ascending: false })
          .limit(5)

        const previousConcepts = (recentSessions || [])
          .map(s => s.concept_name)
          .join(', ')

        // 4. Generate challenges with Claude
        const { data: output } = await chatJSON<{
          concept_name: string
          summary: string
          challenges: {
            explain: { question: string; hint?: string }
            apply: { question: string; scenario?: string }
            counter: { question: string }
          }
        }>({
          system: `You are a Socratic tutor. Your job is to CHALLENGE the user's understanding, not explain concepts.

RULES:
1. Identify the single most important concept in the content slice
2. Generate 3 challenge questions that force RETRIEVAL, not recognition:
   - explain: "Explain in your own words" question
   - apply: "Real-world application" question
   - counter: "When does this NOT apply?" question
3. Make questions specific to the concept, not generic
4. Respond ONLY with valid JSON

CONTEXT:
- Book: "${book.title}" by ${book.author || 'Unknown'}
- Previously covered: ${previousConcepts || 'None yet'}`,
          messages: [
            {
              role: 'user',
              content: `Generate learning challenges for this content slice. Respond with JSON only:

{
  "concept_name": "the key concept",
  "summary": "1-line summary for notification",
  "challenges": {
    "explain": { "question": "...", "hint": "optional" },
    "apply": { "question": "...", "scenario": "optional" },
    "counter": { "question": "..." }
  }
}

Content slice:
---
${slice.slice(0, 6000)}
---`,
            },
          ],
          temperature: 0.7,
        })

        const challenges = {
          v: 1,
          ...output.challenges,
        } as unknown as Json

        const todayActions = [
          `Explain: ${output.challenges.explain.question.slice(0, 80)}...`,
          `Apply: ${output.challenges.apply.question.slice(0, 80)}...`,
          `Counter: ${output.challenges.counter.question.slice(0, 80)}...`,
        ] as unknown as Json

        // 5. Persist learning session
        const { error: insertErr } = await supabase
          .from('learning_sessions')
          .insert({
            user_id: user.id,
            book_id: book.id,
            session_date: today,
            concept_name: output.concept_name,
            content_slice: slice,
            challenges,
            summary: output.summary,
            today_actions: todayActions,
            status: 'pending',
          })

        if (insertErr) throw insertErr

        // 6. Update book position
        await supabase
          .from('books')
          .update({ current_position: newPosition })
          .eq('id', book.id)

        return { status: 'generated', concept: output.concept_name }
      })

      if (result.status === 'generated') processed++
    }

    return { total_users: users.length, processed }
  }
)

// ============================================
// DAILY FITNESS STATUS (6 AM)
// ============================================
export const dailyFitnessStatus = inngest.createFunction(
  {
    id: 'daily-fitness-status',
    name: 'Generate Daily Fitness Status',
  },
  { cron: '0 6 * * *' },
  async ({ step, logger }) => {
    logger.info('Starting daily fitness status generation')

    const supabase = getSupabaseAdmin()

    const users = await step.run('get-users', async () => {
      const { data, error } = await supabase.from('users').select('id, email')
      if (error) throw error
      return data || []
    })

    let processed = 0

    for (const user of users) {
      const result = await step.run(`fitness-${user.id}`, async () => {
        const today = new Date().toISOString().split('T')[0]

        // Check existing
        const { data: existing } = await supabase
          .from('fitness_status')
          .select('id')
          .eq('user_id', user.id)
          .eq('status_date', today)
          .single()

        if (existing) return { status: 'already_generated' }

        // 1. Get active goals
        const { data: goals } = await supabase
          .from('fitness_goals')
          .select('*')
          .eq('user_id', user.id)
          .eq('status', 'active')

        if (!goals || goals.length === 0) {
          return { status: 'no_goals' }
        }

        // 2. Get last 14 days of logs
        const startDate = new Date()
        startDate.setDate(startDate.getDate() - 14)
        const { data: logs } = await supabase
          .from('fitness_logs')
          .select('*')
          .eq('user_id', user.id)
          .gte('log_date', startDate.toISOString().split('T')[0])
          .order('log_date', { ascending: false })

        // 3. Determine missing inputs
        const yesterday = new Date()
        yesterday.setDate(yesterday.getDate() - 1)
        const yesterdayStr = yesterday.toISOString().split('T')[0]
        const yesterdayLogs = (logs || []).filter(l => l.log_date === yesterdayStr)
        const missingYesterday: string[] = []
        if (!yesterdayLogs.find(l => l.log_type === 'workout')) missingYesterday.push('workout')
        if (!yesterdayLogs.find(l => l.log_type === 'nutrition')) missingYesterday.push('food')

        // 4. Generate status with Claude
        const goalsStr = goals
          .map(g => `${g.category}: ${g.metric} → ${g.target_value} ${g.target_unit}${g.deadline ? ` by ${g.deadline}` : ''}`)
          .join('\n')

        const logsStr = (logs || [])
          .slice(0, 30) // Limit context
          .map(l => `${l.log_date} [${l.log_type}]: ${JSON.stringify(l.data)}`)
          .join('\n')

        const { data: output } = await chatJSON<FitnessStatusOutputV1>({
          system: `You are a fitness coach focused on accountability. Be direct and action-first.

Generate a daily fitness status. Respond ONLY with valid JSON matching this shape:
{
  "v": 1,
  "analysis": "2-3 sentence overall assessment",
  "on_track": ["goal that's progressing well", ...],
  "adjustments": ["one change to make today", ...],
  "today_actions": ["max 3 specific actions for today"],
  "flags": ["warnings like missing logs or declining trends"],
  "summary": "1-line notification summary"
}`,
          messages: [
            {
              role: 'user',
              content: `Goals:\n${goalsStr}\n\nRecent logs (14 days):\n${logsStr || 'No logs yet'}\n\nMissing yesterday: ${missingYesterday.join(', ') || 'nothing'}`,
            },
          ],
          temperature: 0.6,
        })

        // 5. Persist
        const { error: insertErr } = await supabase
          .from('fitness_status')
          .insert({
            user_id: user.id,
            status_date: today,
            analysis: output.analysis,
            on_track: output.on_track,
            adjustments: output.adjustments,
            today_actions: output.today_actions,
            flags: output.flags,
          })

        if (insertErr) throw insertErr

        return { status: 'generated', summary: output.summary }
      })

      if (result.status === 'generated') processed++
    }

    return { total_users: users.length, processed }
  }
)

// ============================================
// DAILY INVESTMENT BRIEFING (7 AM weekdays)
// ============================================
export const dailyInvestmentBriefing = inngest.createFunction(
  {
    id: 'daily-investment-briefing',
    name: 'Generate Daily Investment Briefing',
  },
  { cron: '0 7 * * 1-5' },
  async ({ step, logger }) => {
    logger.info('Starting daily investment briefing generation')

    const supabase = getSupabaseAdmin()

    const users = await step.run('get-users', async () => {
      const { data, error } = await supabase.from('users').select('id, email')
      if (error) throw error
      return data || []
    })

    let processed = 0

    for (const user of users) {
      const result = await step.run(`investing-${user.id}`, async () => {
        const today = new Date().toISOString().split('T')[0]

        // Check existing
        const { data: existing } = await supabase
          .from('investment_briefings')
          .select('id')
          .eq('user_id', user.id)
          .eq('briefing_date', today)
          .single()

        if (existing) return { status: 'already_generated' }

        // 1. Get holdings and theses
        const { data: holdings } = await supabase
          .from('holdings')
          .select('*')
          .eq('user_id', user.id)

        if (!holdings || holdings.length === 0) {
          return { status: 'no_holdings' }
        }

        const { data: theses } = await supabase
          .from('theses')
          .select('*')
          .eq('user_id', user.id)
          .eq('status', 'active')

        // 2. Collect all symbols
        const symbols = [
          ...new Set([
            ...holdings.map(h => h.symbol),
            ...(theses || []).map(t => t.symbol),
          ]),
        ]

        // 3. Fetch fresh market data
        let quotes: Awaited<ReturnType<typeof refreshQuotes>>
        try {
          quotes = await refreshQuotes(symbols)
        } catch {
          logger.error('Failed to refresh quotes, using empty data')
          quotes = { quotes: [], cached_at: new Date().toISOString(), is_fresh: false }
        }

        const marketData = {
          v: 1 as const,
          fetched_at: new Date().toISOString(),
          quotes: quotes.quotes,
          portfolio_value: holdings.reduce((sum, h) => {
            const quote = quotes.quotes.find(q => q.symbol === h.symbol)
            const price = quote?.price || Number(h.cost_basis) || 0
            return sum + price * Number(h.shares)
          }, 0),
          portfolio_change: 0,
          portfolio_change_percent: 0,
        }

        // Calculate portfolio change
        const totalCostBasis = holdings.reduce(
          (sum, h) => sum + (Number(h.cost_basis) || 0) * Number(h.shares),
          0
        )
        if (totalCostBasis > 0) {
          marketData.portfolio_change = marketData.portfolio_value - totalCostBasis
          marketData.portfolio_change_percent =
            ((marketData.portfolio_value - totalCostBasis) / totalCostBasis) * 100
        }

        // 4. Format context for Claude
        const holdingsStr = holdings
          .map(h => {
            const q = quotes.quotes.find(q => q.symbol === h.symbol)
            return `${h.symbol}: ${h.shares} shares, cost $${h.cost_basis || 'N/A'}, current $${q?.price?.toFixed(2) || 'N/A'} (${q?.change_percent?.toFixed(1) || '0'}%)`
          })
          .join('\n')

        const thesesStr = (theses || [])
          .map(t => `${t.symbol}: ${t.thesis}\n  Risks: ${JSON.stringify(t.risk_factors)}\n  Exit: ${JSON.stringify(t.exit_criteria)}`)
          .join('\n\n')

        // 5. Generate briefing
        const { data: output } = await chatJSON<{
          analysis: string
          risk_flags: RiskFlag[]
          questions: string[]
          summary: string
          today_actions: string[]
        }>({
          system: `You are a personal investment analyst. Generate a daily portfolio briefing.

RULES:
- Focus on thesis validation, not price prediction
- Highlight when market data might invalidate a thesis
- Ask questions that force critical thinking
- NEVER give buy/sell recommendations
- Respond ONLY with valid JSON

JSON shape:
{
  "analysis": "2-4 paragraph briefing covering what changed and why it matters",
  "risk_flags": [{"symbol": "X", "type": "thesis_violation|concentration|volatility|exit_trigger|general", "message": "...", "severity": "low|medium|high"}],
  "questions": ["thought-provoking questions about positions"],
  "summary": "1-line for notification",
  "today_actions": ["max 3 actions like 'Review NVDA thesis after 15% run'"]
}`,
          messages: [
            {
              role: 'user',
              content: `Portfolio:\n${holdingsStr}\n\nTheses:\n${thesesStr || 'None documented'}\n\nPortfolio value: $${marketData.portfolio_value.toFixed(2)} (${marketData.portfolio_change_percent >= 0 ? '+' : ''}${marketData.portfolio_change_percent.toFixed(1)}% vs cost)`,
            },
          ],
          temperature: 0.6,
        })

        // 6. Persist
        const { error: insertErr } = await supabase
          .from('investment_briefings')
          .insert({
            user_id: user.id,
            briefing_date: today,
            market_data: marketData as unknown as Json,
            analysis: output.analysis,
            risk_flags: output.risk_flags as unknown as Json,
            questions: output.questions as unknown as Json,
            summary: output.summary,
            today_actions: output.today_actions as unknown as Json,
          })

        if (insertErr) throw insertErr

        return { status: 'generated', summary: output.summary }
      })

      if (result.status === 'generated') processed++
    }

    return { total_users: users.length, processed }
  }
)

// ============================================
// MISSING INPUTS CHECK (8 PM)
// "Your system can't help unless you logged X"
// ============================================
export const dailyMissingInputsCheck = inngest.createFunction(
  {
    id: 'daily-missing-inputs',
    name: 'Check for Missing Daily Inputs',
  },
  { cron: '0 20 * * *' }, // 8 PM daily
  async ({ step, logger }) => {
    logger.info('Checking for missing daily inputs')

    const supabase = getSupabaseAdmin()

    const users = await step.run('get-users', async () => {
      const { data, error } = await supabase
        .from('users')
        .select('id, email, push_subscription')
      if (error) throw error
      return data || []
    })

    for (const user of users) {
      await step.run(`check-${user.id}`, async () => {
        const today = new Date().toISOString().split('T')[0]

        // Check what's logged today
        const { data: todayLogs } = await supabase
          .from('fitness_logs')
          .select('log_type')
          .eq('user_id', user.id)
          .eq('log_date', today)

        const loggedTypes = new Set((todayLogs || []).map(l => l.log_type))
        const missing: string[] = []

        if (!loggedTypes.has('workout')) missing.push('workout')
        if (!loggedTypes.has('nutrition')) missing.push('food')

        // Check if reading session was completed
        const { data: session } = await supabase
          .from('learning_sessions')
          .select('status')
          .eq('user_id', user.id)
          .eq('session_date', today)
          .single()

        if (session && session.status === 'pending') {
          missing.push('reading challenge')
        }

        if (missing.length > 0) {
          logger.info(`User ${user.email} missing: ${missing.join(', ')}`)
          // TODO: Send push notification when notifications are implemented
          // await sendNotification(user.id, 'Quick update needed', `Missing today: ${missing.join(', ')}`)
        }

        return { missing }
      })
    }

    return { checked: users.length }
  }
)

// Export all functions for registration
export const functions = [
  dailyReadingSummary,
  dailyFitnessStatus,
  dailyInvestmentBriefing,
  dailyMissingInputsCheck,
]
