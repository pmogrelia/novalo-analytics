'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { getSupabaseClient } from '@/lib/supabase/client'
import type { AgentKey } from '@/lib/types'
import type { TodayResponse, TodaySection } from '@/lib/engines/types'

interface Reminder {
  id: string
  title: string
  description?: string
  agent_key?: AgentKey
  is_completed: boolean
}

export default function HomePage() {
  const [userName, setUserName] = useState('')
  const [todayData, setTodayData] = useState<TodayResponse | null>(null)
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [loading, setLoading] = useState(true)

  const today = new Date().toLocaleDateString('en-US', { 
    weekday: 'long', 
    month: 'long', 
    day: 'numeric' 
  })

  useEffect(() => {
    async function load() {
      try {
        // Fetch user name from Supabase auth
        const supabase = getSupabaseClient()
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          setUserName(user.user_metadata?.name || user.email?.split('@')[0] || 'there')
        }

        // Fetch today's data from the API
        const res = await fetch('/api/today')
        if (res.ok) {
          const data: TodayResponse = await res.json()
          setTodayData(data)

          // Build reminders from today_actions across engines
          const built: Reminder[] = []
          if (data.mind?.today_actions) {
            data.mind.today_actions.forEach((action, i) => {
              built.push({
                id: `mind-${i}`,
                title: action.length > 60 ? action.slice(0, 60) + '...' : action,
                description: data.mind?.title,
                agent_key: 'reading',
                is_completed: data.mind?.status === 'completed',
              })
            })
          }
          if (data.money?.today_actions) {
            data.money.today_actions.forEach((action, i) => {
              built.push({
                id: `money-${i}`,
                title: action.length > 60 ? action.slice(0, 60) + '...' : action,
                description: 'Investment briefing',
                agent_key: 'investing',
                is_completed: false,
              })
            })
          }
          if (data.body?.today_actions) {
            data.body.today_actions.forEach((action, i) => {
              built.push({
                id: `body-${i}`,
                title: action.length > 60 ? action.slice(0, 60) + '...' : action,
                description: 'Fitness status',
                agent_key: 'fitness',
                is_completed: false,
              })
            })
          }
          setReminders(built.length > 0 ? built.slice(0, 5) : [])
        }
      } catch (err) {
        console.error('Failed to load home data:', err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const toggleReminder = (id: string) => {
    setReminders(prev => 
      prev.map(r => r.id === id ? { ...r, is_completed: !r.is_completed } : r)
    )
  }

  const getMomentum = () => {
    const mind = todayData?.mind
    const money = todayData?.money
    const body = todayData?.body
    
    const readingLabel = mind?.title?.split(' — ')?.[1] || mind?.title || 'No book'
    const readingValue = mind?.status === 'completed' ? 'Done' : mind ? 'Pending' : '—'
    
    const changePercent = (money?.meta as Record<string, unknown>)?.portfolio_change_percent
    const investingValue = changePercent != null ? `${Number(changePercent) >= 0 ? '+' : ''}${Number(changePercent).toFixed(2)}` : '—'
    
    const bodyActions = body?.today_actions?.length || 0
    const fitnessValue = bodyActions > 0 ? `${bodyActions}` : '—'

    return {
      reading: { value: readingValue, unit: '', label: readingLabel },
      investing: { value: investingValue, unit: '%', label: 'Portfolio today' },
      fitness: { value: fitnessValue, unit: 'tasks', label: 'Today\'s actions' },
    }
  }

  const getHighlights = () => {
    const highlights: Array<{ agent_key: AgentKey; title: string; description: string; action_label: string }> = []
    
    if (todayData?.mind) {
      highlights.push({
        agent_key: 'reading',
        title: todayData.mind.status === 'pending' ? 'New session ready' : 'Session complete',
        description: todayData.mind.title,
        action_label: todayData.mind.status === 'pending' ? 'Start now' : 'Review',
      })
    }
    if (todayData?.money) {
      highlights.push({
        agent_key: 'investing',
        title: 'Daily briefing',
        description: todayData.money.title,
        action_label: 'View details',
      })
    }
    if (todayData?.body) {
      highlights.push({
        agent_key: 'fitness',
        title: 'Daily status',
        description: todayData.body.today_actions?.[0] || 'Check your fitness plan',
        action_label: 'View plan',
      })
    }
    
    return highlights
  }

  const getAgentUrl = (key: AgentKey) => {
    switch (key) {
      case 'reading': return '/app/reading'
      case 'investing': return '/app/investing'
      case 'fitness': return '/app/fitness'
    }
  }

  const momentum = getMomentum()
  const highlights = getHighlights()

  if (loading) {
    return (
      <div className="px-5 py-6 max-w-lg mx-auto">
        <header className="mb-8">
          <div className="h-4 w-32 bg-muted rounded animate-pulse" />
          <div className="h-7 w-48 bg-muted rounded animate-pulse mt-2" />
        </header>
        <div className="grid grid-cols-3 gap-2.5 mb-8">
          {[1, 2, 3].map(i => (
            <div key={i} className="card-sleek rounded-2xl p-3.5 h-16 animate-pulse bg-muted" />
          ))}
        </div>
        <div className="card-sleek rounded-2xl p-4 space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-10 bg-muted rounded animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="px-5 py-6 max-w-lg mx-auto">
      {/* Header */}
      <header className="mb-8">
        <p className="text-muted-foreground text-sm">{today}</p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground mt-1">
          Hi, {userName}
        </h1>
      </header>

      {/* Cross-engine Flags */}
      {todayData?.flags && todayData.flags.length > 0 && (
        <div className="mb-6 space-y-2">
          {todayData.flags.map((flag, i) => (
            <div key={i} className="bg-yellow-500/10 border border-yellow-500/20 text-yellow-700 dark:text-yellow-400 text-sm rounded-xl px-4 py-2.5">
              {flag}
            </div>
          ))}
        </div>
      )}

      {/* Momentum Stats */}
      <section className="mb-8">
        <h2 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Momentum
        </h2>
        <div className="grid grid-cols-3 gap-2.5">
          {Object.entries(momentum).map(([key, data]) => (
            <Link 
              key={key}
              href={getAgentUrl(key as AgentKey)}
              className="card-sleek rounded-2xl p-3.5 transition-sleek"
            >
              <div className="flex items-baseline gap-0.5">
                <span className={cn(
                  'text-xl font-semibold tracking-tight',
                  key === 'investing' && data.value.toString().startsWith('+') ? 'text-[#16A34A]' : 'text-foreground'
                )}>
                  {data.value}
                </span>
                {data.unit && <span className="text-[11px] text-muted-foreground">{data.unit}</span>}
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{data.label}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Today's Tasks */}
      {reminders.length > 0 && (
        <section className="mb-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              Today
            </h2>
            <span className="text-[11px] text-muted-foreground">
              {reminders.filter(r => !r.is_completed).length} remaining
            </span>
          </div>
          <div className="card-sleek rounded-2xl overflow-hidden">
            <ul className="divide-y divide-border/50">
              {reminders.map((reminder, index) => (
                <li 
                  key={reminder.id} 
                  className={cn(
                    "flex items-start gap-3.5 p-4 transition-sleek",
                    index === 0 && "animate-fade-in"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => toggleReminder(reminder.id)}
                    className={cn(
                      'w-5 h-5 rounded-full border-[1.5px] flex items-center justify-center shrink-0 mt-0.5 transition-sleek',
                      reminder.is_completed 
                        ? 'bg-foreground border-foreground' 
                        : 'border-border hover:border-foreground/40'
                    )}
                  >
                    {reminder.is_completed && (
                      <svg className="w-2.5 h-2.5 text-background" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className={cn(
                      'text-[15px] font-medium leading-snug',
                      reminder.is_completed ? 'text-muted-foreground line-through' : 'text-foreground'
                    )}>
                      {reminder.title}
                    </p>
                    {reminder.description && (
                      <p className="text-sm text-muted-foreground mt-0.5 truncate">
                        {reminder.description}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Agent Insights */}
      {highlights.length > 0 && (
        <section>
          <h2 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-3">
            Insights
          </h2>
          <div className="space-y-2.5">
            {highlights.map((highlight) => (
              <Link 
                key={highlight.agent_key} 
                href={getAgentUrl(highlight.agent_key)}
                className="block card-sleek rounded-2xl p-4 transition-sleek"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-foreground flex items-center justify-center shrink-0">
                    {highlight.agent_key === 'reading' && (
                      <svg className="w-4 h-4 text-background" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
                      </svg>
                    )}
                    {highlight.agent_key === 'investing' && (
                      <svg className="w-4 h-4 text-background" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941" />
                      </svg>
                    )}
                    {highlight.agent_key === 'fitness' && (
                      <svg className="w-4 h-4 text-background" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
                      </svg>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-foreground text-[15px]">{highlight.title}</h3>
                    <p className="text-sm text-muted-foreground mt-1 leading-relaxed line-clamp-2">
                      {highlight.description}
                    </p>
                    {highlight.action_label && (
                      <div className="flex items-center gap-1 mt-2.5 text-[#FF6B6B] text-sm font-medium">
                        {highlight.action_label}
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                        </svg>
                      </div>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Empty state */}
      {!todayData?.mind && !todayData?.body && !todayData?.money && !loading && (
        <div className="text-center py-12 text-muted-foreground">
          <p className="text-lg font-medium">No data yet</p>
          <p className="text-sm mt-1">Start by adding books, holdings, or logging a workout.</p>
        </div>
      )}
    </div>
  )
}
