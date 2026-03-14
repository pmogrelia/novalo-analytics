'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Switch } from '@/components/ui/switch'
import { Spinner } from '@/components/ui/spinner'
import { getSupabaseClient } from '@/lib/supabase/client'
import type { AgentKey } from '@/lib/types'
import type { User } from '@supabase/supabase-js'

const agentConfig: Record<AgentKey, { label: string; description: string }> = {
  reading: { label: 'Reading', description: 'Summaries and insights from your library' },
  investing: { label: 'Investing', description: 'Portfolio tracking and strategies' },
  fitness: { label: 'Fitness', description: 'Workout and nutrition tracking' },
}

export default function ProfilePage() {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [loggingOut, setLoggingOut] = useState(false)
  const [enabledAgents, setEnabledAgents] = useState<AgentKey[]>(['reading', 'investing', 'fitness'])
  const [notifications, setNotifications] = useState(true)

  useEffect(() => {
    const supabase = getSupabaseClient()
    
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user)
      setLoading(false)
    })
  }, [])

  const toggleAgent = (agent: AgentKey) => {
    setEnabledAgents(prev => 
      prev.includes(agent)
        ? prev.filter(a => a !== agent)
        : [...prev, agent]
    )
  }

  const handleLogout = async () => {
    setLoggingOut(true)
    const supabase = getSupabaseClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <Spinner className="h-8 w-8" />
      </div>
    )
  }

  const userName = user?.user_metadata?.name || user?.email?.split('@')[0] || 'User'
  const userEmail = user?.email || ''
  const createdAt = user?.created_at || new Date().toISOString()

  return (
    <div className="px-5 py-6 max-w-lg mx-auto">
      {/* Header */}
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Profile</h1>
      </header>

      {/* User Info */}
      <section className="mb-6">
        <div className="card-sleek rounded-2xl p-5">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-foreground flex items-center justify-center text-background text-xl font-semibold">
              {userName.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground">{userName}</h2>
              <p className="text-sm text-muted-foreground">{userEmail}</p>
              <p className="text-[12px] text-muted-foreground mt-0.5">
                Since {new Date(createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Agents */}
      <section className="mb-6">
        <h2 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Agents
        </h2>
        <div className="card-sleek rounded-2xl overflow-hidden">
          <ul className="divide-y divide-border/50">
            {(Object.keys(agentConfig) as AgentKey[]).map((agent) => {
              const config = agentConfig[agent]
              const isEnabled = enabledAgents.includes(agent)
              
              return (
                <li key={agent} className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-medium text-foreground text-[15px]">{config.label}</p>
                    <p className="text-sm text-muted-foreground mt-0.5">{config.description}</p>
                  </div>
                  <Switch
                    checked={isEnabled}
                    onCheckedChange={() => toggleAgent(agent)}
                  />
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      {/* Settings */}
      <section className="mb-6">
        <h2 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Settings
        </h2>
        <div className="card-sleek rounded-2xl overflow-hidden">
          <ul className="divide-y divide-border/50">
            <li className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-secondary/80 flex items-center justify-center">
                  <svg className="w-4 h-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
                  </svg>
                </div>
                <span className="font-medium text-foreground text-[15px]">Notifications</span>
              </div>
              <Switch
                checked={notifications}
                onCheckedChange={setNotifications}
              />
            </li>
            
            <li className="p-4 cursor-pointer hover:bg-secondary/30 transition-sleek">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-secondary/80 flex items-center justify-center">
                    <svg className="w-4 h-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                    </svg>
                  </div>
                  <span className="font-medium text-foreground text-[15px]">Privacy & Security</span>
                </div>
                <svg className="w-4 h-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                </svg>
              </div>
            </li>
            
            <li className="p-4 cursor-pointer hover:bg-secondary/30 transition-sleek">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-secondary/80 flex items-center justify-center">
                    <svg className="w-4 h-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" />
                    </svg>
                  </div>
                  <span className="font-medium text-foreground text-[15px]">Help & Support</span>
                </div>
                <svg className="w-4 h-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                </svg>
              </div>
            </li>
          </ul>
        </div>
      </section>

      {/* Account */}
      <section className="mb-8">
        <h2 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Account
        </h2>
        <div className="card-sleek rounded-2xl overflow-hidden">
          <ul className="divide-y divide-border/50">
            <li 
              className="p-4 cursor-pointer hover:bg-secondary/30 transition-sleek"
              onClick={handleLogout}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-secondary/80 flex items-center justify-center">
                    {loggingOut ? (
                      <Spinner className="h-4 w-4" />
                    ) : (
                      <svg className="w-4 h-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
                      </svg>
                    )}
                  </div>
                  <span className="font-medium text-foreground text-[15px]">
                    {loggingOut ? 'Logging out...' : 'Log out'}
                  </span>
                </div>
                <svg className="w-4 h-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                </svg>
              </div>
            </li>
            
            <li className="p-4 cursor-pointer hover:bg-destructive/5 transition-sleek">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-destructive/10 flex items-center justify-center">
                    <svg className="w-4 h-4 text-destructive" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                    </svg>
                  </div>
                  <span className="font-medium text-destructive text-[15px]">Delete account</span>
                </div>
                <svg className="w-4 h-4 text-destructive" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                </svg>
              </div>
            </li>
          </ul>
        </div>
        <p className="text-[11px] text-muted-foreground mt-2.5 px-1 leading-relaxed">
          Deleting your account will permanently remove all your data.
        </p>
      </section>

      {/* Version */}
      <p className="text-center text-[11px] text-muted-foreground/60">
        novalo v1.0.0
      </p>
    </div>
  )
}
