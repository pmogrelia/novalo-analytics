import { streamText } from 'ai'
import { anthropic } from '@ai-sdk/anthropic'
import { createClient } from '@supabase/supabase-js'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { getSystemPrompt } from '@/lib/claude'
import { getBooks } from '@/lib/dal/reading'
import { getHoldings, getTheses } from '@/lib/dal/investing'
import { getActiveGoals, getLogs } from '@/lib/dal/fitness'
import { rateLimit } from '@/lib/rate-limit'

export const maxDuration = 60 // Allow up to 60 seconds for streaming

export async function POST(request: Request) {
  try {
    let user: { id: string } | null = null

    // Support Bearer token for curl/script verification
    const authHeader = request.headers.get('Authorization')
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.slice(7)
      const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
      )
      const { data: { user: tokenUser } } = await supabase.auth.getUser(token)
      user = tokenUser
    } else {
      const supabase = await createServerClient()
      const { data: { user: cookieUser } } = await supabase.auth.getUser()
      user = cookieUser
    }

    if (!user) {
      return new Response('Unauthorized', { status: 401 })
    }

    // Rate limit: 20 requests per minute per user
    const { limited, remaining, resetMs } = rateLimit(user.id, 20, 60_000)
    if (limited) {
      return new Response('Too many requests. Please wait a moment.', {
        status: 429,
        headers: {
          'Retry-After': String(Math.ceil(resetMs / 1000)),
          'X-RateLimit-Remaining': '0',
        },
      })
    }
    
    const body = await request.json()
    const { messages, engine = 'general', contextId } = body
    
    // Build context based on engine
    let context: Record<string, string> = {}
    
    switch (engine) {
      case 'reading': {
        const books = await getBooks(user.id)
        const activeBook = books.find(b => b.status === 'active') || books[0]
        if (activeBook) {
          context.bookTitle = activeBook.title
          context.bookContent = activeBook.content?.slice(0, 3000) || ''
        }
        break
      }
      
      case 'investing': {
        const [holdings, theses] = await Promise.all([
          getHoldings(user.id),
          getTheses(user.id),
        ])
        
        if (holdings.length > 0) {
          context.holdings = holdings
            .map(h => `${h.symbol}: ${h.shares} shares @ $${h.cost_basis || 'N/A'}`)
            .join('\n')
        }
        
        if (theses.length > 0) {
          context.theses = theses
            .map(t => `${t.symbol}: ${t.thesis}`)
            .join('\n\n')
        }
        break
      }
      
      case 'fitness': {
        const [goals, logs] = await Promise.all([
          getActiveGoals(user.id),
          getLogs(user.id, 7),
        ])
        
        if (goals.length > 0) {
          context.goals = goals
            .map(g => `${g.category}: ${g.metric} - Target: ${g.target_value} ${g.target_unit}`)
            .join('\n')
        }
        
        if (logs.length > 0) {
          const workouts = logs.filter(l => l.log_type === 'workout')
          const nutrition = logs.filter(l => l.log_type === 'nutrition')
          
          const logSummary = []
          if (workouts.length > 0) {
            logSummary.push(`Workouts this week: ${workouts.length}`)
          }
          if (nutrition.length > 0) {
            logSummary.push(`Nutrition logged: ${nutrition.length} days`)
          }
          context.recentLogs = logSummary.join('\n')
        }
        break
      }
    }
    
    // Get system prompt
    const systemPrompt = getSystemPrompt(engine, context)
    
    // Stream response using Vercel AI SDK
    const result = streamText({
      model: anthropic('claude-sonnet-4-20250514'),
      system: systemPrompt,
      messages: messages.map((m: { role: string; content: string }) => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      })),
      temperature: 0.7,
      maxOutputTokens: 2000,
    })
    
    return result.toUIMessageStreamResponse()
  } catch (error) {
    console.error('Chat API error:', error)
    return new Response('Internal Server Error', { status: 500 })
  }
}
