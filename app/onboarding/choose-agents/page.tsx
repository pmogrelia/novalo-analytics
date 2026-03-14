'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { cn } from '@/lib/utils'
import type { AgentKey } from '@/lib/types'
import { Check } from 'lucide-react'

interface AgentOption {
  key: AgentKey
  name: string
  tagline: string
  description: string
}

const agents: AgentOption[] = [
  {
    key: 'reading',
    name: 'Reading',
    tagline: 'Learn faster',
    description: 'Upload books and articles. Get daily summaries. Ask questions anytime.',
  },
  {
    key: 'investing',
    name: 'Investing',
    tagline: 'Invest smarter',
    description: 'Track your portfolio. Get AI insights. Make informed decisions.',
  },
  {
    key: 'fitness',
    name: 'Fitness',
    tagline: 'Stay consistent',
    description: 'Log workouts and nutrition. Build streaks. Hit your goals.',
  },
]

export default function ChooseAgentsPage() {
  const router = useRouter()
  const [selectedAgents, setSelectedAgents] = useState<AgentKey[]>([])
  const [isLoading, setIsLoading] = useState(false)

  const toggleAgent = (key: AgentKey) => {
    setSelectedAgents(prev => 
      prev.includes(key) 
        ? prev.filter(k => k !== key)
        : [...prev, key]
    )
  }

  const handleContinue = async () => {
    if (selectedAgents.length === 0) return
    
    setIsLoading(true)
    
    try {
      await new Promise(resolve => setTimeout(resolve, 800))
      router.push('/app/home')
    } catch (error) {
      console.error('Failed to save agents:', error)
      setIsLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-background px-6 py-8">
      <div className="max-w-md mx-auto">
        {/* Progress */}
        <div className="flex items-center justify-center mb-12">
          <div className="flex items-center gap-2">
            <div className="w-8 h-1 rounded-full bg-foreground" />
            <div className="w-8 h-1 rounded-full bg-border" />
          </div>
        </div>

        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground text-balance">
            Choose your agents
          </h1>
          <p className="text-muted-foreground mt-3 text-balance">
            Select the areas where you want AI assistance. You can change this anytime.
          </p>
        </div>

        {/* Agent Cards */}
        <div className="space-y-4">
          {agents.map((agent) => {
            const isSelected = selectedAgents.includes(agent.key)
            
            return (
              <button
                key={agent.key}
                type="button"
                onClick={() => toggleAgent(agent.key)}
                className={cn(
                  'w-full text-left p-6 rounded-2xl border-2 transition-all duration-200',
                  isSelected 
                    ? 'border-foreground bg-foreground/5' 
                    : 'border-border bg-card hover:border-foreground/30'
                )}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-lg font-semibold text-foreground">
                        {agent.name}
                      </h3>
                      <span className="text-sm text-muted-foreground">
                        {agent.tagline}
                      </span>
                    </div>
                    <p className="text-muted-foreground text-sm leading-relaxed">
                      {agent.description}
                    </p>
                  </div>
                  <div className={cn(
                    'w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ml-4 transition-colors',
                    isSelected 
                      ? 'bg-foreground border-foreground' 
                      : 'border-border'
                  )}>
                    {isSelected && <Check className="h-4 w-4 text-background" />}
                  </div>
                </div>
              </button>
            )
          })}
        </div>

        {/* Privacy Note */}
        <div className="mt-8 p-4 bg-secondary/50 rounded-xl">
          <p className="text-sm text-muted-foreground leading-relaxed">
            <span className="font-medium text-foreground">Your data stays yours.</span>{' '}
            We only store what you add. Delete anything, anytime.
          </p>
        </div>

        {/* Actions */}
        <div className="mt-8 space-y-4">
          <Button
            onClick={handleContinue}
            disabled={selectedAgents.length === 0 || isLoading}
            className="w-full h-14 bg-foreground text-background hover:bg-foreground/90 font-medium text-base rounded-xl disabled:opacity-40"
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <Spinner className="h-4 w-4" />
                Setting up...
              </span>
            ) : selectedAgents.length === 0 ? (
              'Select at least one'
            ) : (
              'Continue'
            )}
          </Button>

          <button
            type="button"
            onClick={() => router.push('/app/home')}
            className="w-full text-center text-sm text-muted-foreground hover:text-foreground transition-colors py-2"
            disabled={isLoading}
          >
            Skip for now
          </button>
        </div>
      </div>
    </main>
  )
}
