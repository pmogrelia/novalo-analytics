'use client'

import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Spinner } from '@/components/ui/spinner'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import type { TimeRange, Portfolio, PortfolioAsset } from '@/lib/types'
import { cn } from '@/lib/utils'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, AreaChart, Area } from 'recharts'
import { useChatAI } from '@/hooks/use-chat-ai'
import { getMessageText } from '@/lib/chat-helpers'

const timeRanges: TimeRange[] = ['1D', '1W', '1M', '1Y', 'ALL']

export default function InvestingPage() {
  const [timeRange, setTimeRange] = useState<TimeRange>('1M')
  const [portfolio, setPortfolio] = useState<Portfolio>({
    total_value: 0,
    total_change: 0,
    change_percent: 0,
    assets: [],
    history: [],
  })
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'holdings' | 'strategies' | 'insights'>('holdings')

  // Add holding dialog
  const [isAddHoldingOpen, setIsAddHoldingOpen] = useState(false)
  const [holdingSymbol, setHoldingSymbol] = useState('')
  const [holdingShares, setHoldingShares] = useState('')
  const [holdingCostBasis, setHoldingCostBasis] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  // AI Chat
  const {
    messages,
    input: chatInput,
    setInput: setChatInput,
    handleSubmit: handleChatSubmit,
    handleInputChange,
    isLoading: isThinking,
  } = useChatAI({ engine: 'investing' })
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const isPositiveChange = portfolio.change_percent >= 0

  useEffect(() => {
    fetchPortfolio()
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const fetchPortfolio = async () => {
    try {
      setLoading(true)
      const res = await fetch('/api/investing/portfolio')
      const json = await res.json()
      
      if (json.data) {
        setPortfolio(json.data)
      }
    } catch (err) {
      console.error('Failed to fetch portfolio:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleAddHolding = async () => {
    if (!holdingSymbol.trim() || !holdingShares) return
    
    setIsSaving(true)
    
    try {
      const res = await fetch('/api/investing/holdings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol: holdingSymbol.toUpperCase(),
          shares: parseFloat(holdingShares),
          cost_basis: holdingCostBasis ? parseFloat(holdingCostBasis) : null,
        }),
      })
      
      if (res.ok) {
        const collector = typeof window !== 'undefined'
          ? (window as Window & { __collector?: { emit?: (type: string, data?: Record<string, unknown>) => void } }).__collector
          : undefined

        if (collector?.emit) {
          collector.emit('action_completed', {
            feature: 'investing',
            action: 'add_holding',
            symbol: holdingSymbol.toUpperCase(),
            shares: parseFloat(holdingShares),
          })
        }
        setIsAddHoldingOpen(false)
        setHoldingSymbol('')
        setHoldingShares('')
        setHoldingCostBasis('')
        fetchPortfolio() // Refresh portfolio
      }
    } catch (err) {
      console.error('Failed to add holding:', err)
    } finally {
      setIsSaving(false)
    }
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value)
  }

  const suggestedPrompts = [
    "Should I rebalance?",
    "Explain my allocation",
    "Market outlook",
    "Tax-loss harvest?"
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <Spinner className="h-8 w-8" />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-[calc(100vh-80px)]">
      {/* Scrollable Content Area */}
      <div className="flex-1 overflow-auto">
        <div className="px-5 py-6 max-w-lg mx-auto">
          {/* Header */}
          <header className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">Investing</h1>
              <p className="text-muted-foreground text-sm mt-0.5">Portfolio overview</p>
            </div>
            
            <Dialog open={isAddHoldingOpen} onOpenChange={setIsAddHoldingOpen}>
              <DialogTrigger asChild>
                <button
                  type="button"
                  className="w-10 h-10 rounded-full bg-foreground flex items-center justify-center text-background hover:bg-foreground/90 transition-sleek shadow-lg"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                  </svg>
                </button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md rounded-2xl border-border/50 bg-card/95 backdrop-blur-xl">
                <DialogHeader>
                  <DialogTitle className="text-foreground">Add holding</DialogTitle>
                  <DialogDescription className="text-muted-foreground">
                    Track a stock or ETF in your portfolio
                  </DialogDescription>
                </DialogHeader>
                
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="symbol" className="text-foreground text-sm font-medium">Symbol</Label>
                    <Input
                      id="symbol"
                      placeholder="AAPL"
                      value={holdingSymbol}
                      onChange={(e) => setHoldingSymbol(e.target.value.toUpperCase())}
                      className="h-11 bg-secondary/60 border-0 rounded-xl text-[15px] uppercase"
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="shares" className="text-foreground text-sm font-medium">Shares</Label>
                      <Input
                        id="shares"
                        type="number"
                        placeholder="10"
                        value={holdingShares}
                        onChange={(e) => setHoldingShares(e.target.value)}
                        className="h-11 bg-secondary/60 border-0 rounded-xl text-[15px]"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="cost" className="text-foreground text-sm font-medium">Avg Cost</Label>
                      <Input
                        id="cost"
                        type="number"
                        placeholder="150.00"
                        value={holdingCostBasis}
                        onChange={(e) => setHoldingCostBasis(e.target.value)}
                        className="h-11 bg-secondary/60 border-0 rounded-xl text-[15px]"
                      />
                    </div>
                  </div>
                </div>
                
                <DialogFooter className="gap-2">
                  <Button variant="outline" onClick={() => setIsAddHoldingOpen(false)} className="bg-transparent border-border/60 rounded-xl h-10">
                    Cancel
                  </Button>
                  <Button
                    onClick={handleAddHolding}
                    disabled={!holdingSymbol.trim() || !holdingShares || isSaving}
                    className="bg-foreground text-background hover:bg-foreground/90 rounded-xl h-10 px-5"
                  >
                    {isSaving ? <Spinner className="h-4 w-4" /> : 'Add'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </header>

          {/* Portfolio Value Card */}
          <section className="mb-6">
            <div className="card-sleek rounded-2xl p-5">
              <p className="text-sm text-muted-foreground">Total value</p>
              <p className="text-3xl font-semibold text-foreground mt-1 tracking-tight">
                {formatCurrency(portfolio.total_value)}
              </p>
              {portfolio.total_value > 0 && (
                <>
                  <div className={cn(
                    'flex items-center gap-2 mt-2',
                    isPositiveChange ? 'text-[#16A34A]' : 'text-destructive'
                  )}>
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d={isPositiveChange ? "M4.5 10.5L12 3m0 0l7.5 7.5M12 3v18" : "M19.5 13.5L12 21m0 0l-7.5-7.5M12 21V3"} />
                    </svg>
                    <span className="font-semibold text-sm">
                      {isPositiveChange ? '+' : ''}{formatCurrency(portfolio.total_change)}
                    </span>
                    <span className="text-sm opacity-80">
                      ({isPositiveChange ? '+' : ''}{portfolio.change_percent.toFixed(2)}%)
                    </span>
                  </div>

                  {/* Time Range Selector */}
                  <div className="flex items-center gap-0.5 mt-5 bg-secondary/60 rounded-xl p-1">
                    {timeRanges.map((range) => (
                      <button
                        key={range}
                        type="button"
                        onClick={() => setTimeRange(range)}
                        className={cn(
                          'flex-1 h-7 text-xs font-medium rounded-lg transition-sleek',
                          timeRange === range 
                            ? 'bg-card text-foreground shadow-sm' 
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {range}
                      </button>
                    ))}
                  </div>

                  {/* Chart */}
                  {portfolio.history.length > 0 && (
                    <div className="h-28 w-full mt-4 -mx-2">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={portfolio.history}>
                          <defs>
                            <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor={isPositiveChange ? '#16A34A' : '#DC2626'} stopOpacity={0.15}/>
                              <stop offset="95%" stopColor={isPositiveChange ? '#16A34A' : '#DC2626'} stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <Area
                            type="monotone"
                            dataKey="value"
                            stroke={isPositiveChange ? '#16A34A' : '#DC2626'}
                            strokeWidth={2}
                            fill="url(#chartGradient)"
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: 'var(--card)',
                              border: '1px solid var(--border)',
                              borderRadius: '12px',
                              fontSize: '12px',
                              boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                            }}
                            formatter={(value: number) => [formatCurrency(value), '']}
                            labelFormatter={() => ''}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </>
              )}
              
              {portfolio.total_value === 0 && (
                <p className="text-muted-foreground text-sm mt-4">
                  Add your first holding to start tracking
                </p>
              )}
            </div>
          </section>

          {/* Allocation */}
          {portfolio.assets.length > 0 && (
            <section className="mb-6">
              <h2 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                Allocation
              </h2>
              <div className="card-sleek rounded-2xl p-4">
                <div className="flex items-center gap-5">
                  <div className="w-20 h-20 shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={portfolio.assets}
                          dataKey="allocation"
                          nameKey="symbol"
                          cx="50%"
                          cy="50%"
                          innerRadius={24}
                          outerRadius={38}
                          paddingAngle={4}
                          strokeWidth={0}
                        >
                          {portfolio.assets.map((asset, index) => (
                            <Cell key={`cell-${index}`} fill={asset.color} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex-1 space-y-2.5">
                    {portfolio.assets.map((asset) => (
                      <div key={asset.id} className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div 
                            className="w-2 h-2 rounded-full" 
                            style={{ backgroundColor: asset.color }}
                          />
                          <span className="text-sm font-medium text-foreground">{asset.symbol}</span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="text-sm text-muted-foreground tabular-nums">{asset.allocation}%</span>
                          <span className={cn(
                            'text-xs font-medium tabular-nums w-12 text-right',
                            asset.change_percent >= 0 ? 'text-[#16A34A]' : 'text-destructive'
                          )}>
                            {asset.change_percent >= 0 ? '+' : ''}{asset.change_percent}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Tabs */}
          <div className="flex items-center gap-1.5 mb-4">
            {(['holdings', 'strategies', 'insights'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={cn(
                  'px-3.5 py-1.5 text-sm font-medium rounded-full transition-sleek capitalize',
                  activeTab === tab 
                    ? 'bg-foreground text-background' 
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
                )}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Holdings */}
          {activeTab === 'holdings' && (
            <section className="space-y-2.5">
              {portfolio.assets.length === 0 ? (
                <div className="card-sleek rounded-2xl p-6 text-center">
                  <p className="text-muted-foreground text-sm">No holdings yet</p>
                  <Button onClick={() => setIsAddHoldingOpen(true)} variant="outline" className="mt-3 rounded-xl">
                    Add your first holding
                  </Button>
                </div>
              ) : (
                portfolio.assets.map((asset) => (
                  <div key={asset.id} className="card-sleek rounded-2xl p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div 
                          className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-semibold text-xs"
                          style={{ backgroundColor: asset.color }}
                        >
                          {asset.symbol.slice(0, 2)}
                        </div>
                        <div>
                          <h3 className="font-medium text-foreground text-[15px]">{asset.symbol}</h3>
                          <p className="text-sm text-muted-foreground">{asset.shares} shares</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-foreground">{formatCurrency(asset.value)}</p>
                        <p className={cn(
                          'text-sm',
                          asset.change_percent >= 0 ? 'text-[#16A34A]' : 'text-destructive'
                        )}>
                          {asset.change_percent >= 0 ? '+' : ''}{asset.change_percent}%
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </section>
          )}

          {/* Strategies */}
          {activeTab === 'strategies' && (
            <section className="space-y-2.5">
              <div className="card-sleek rounded-2xl p-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#F59E0B]/10 flex items-center justify-center shrink-0">
                    <svg className="w-4 h-4 text-[#F59E0B]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-foreground text-[15px]">Rebalance suggestion</h3>
                    <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                      {portfolio.assets.length > 0 
                        ? 'Review your allocation periodically to maintain your target mix.'
                        : 'Add holdings to get personalized rebalancing suggestions.'}
                    </p>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Insights */}
          {activeTab === 'insights' && (
            <section className="space-y-2.5">
              <div className="card-sleek rounded-2xl p-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#3B82F6]/10 flex items-center justify-center shrink-0">
                    <svg className="w-4 h-4 text-[#3B82F6]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="font-medium text-foreground text-[15px]">Portfolio tracking</h3>
                    <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                      {portfolio.assets.length > 0
                        ? `Tracking ${portfolio.assets.length} holding${portfolio.assets.length > 1 ? 's' : ''}. Add more to diversify.`
                        : 'Start adding holdings to get insights about your portfolio.'}
                    </p>
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Native Chat Panel */}
      <div className="border-t border-border/50 bg-card/50 backdrop-blur-xl">
        {/* Chat Messages (collapsible) */}
        {messages.length > 0 && (
          <ScrollArea className="h-48 px-5 py-4">
            <div className="space-y-3 max-w-lg mx-auto">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    'flex animate-message-in',
                    msg.role === 'user' ? 'justify-end' : 'justify-start'
                  )}
                >
                  <div
                    className={cn(
                      'max-w-[85%] rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed',
                      msg.role === 'user'
                        ? 'bg-foreground text-background'
                        : 'bg-secondary/80 text-foreground'
                    )}
                  >
                    {getMessageText(msg)}
                  </div>
                </div>
              ))}
              {isThinking && (
                <div className="flex justify-start animate-message-in">
                  <div className="bg-secondary/80 rounded-2xl px-4 py-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 bg-muted-foreground/60 rounded-full animate-pulse-dot" />
                      <span className="w-1.5 h-1.5 bg-muted-foreground/60 rounded-full animate-pulse-dot-delay-1" />
                      <span className="w-1.5 h-1.5 bg-muted-foreground/60 rounded-full animate-pulse-dot-delay-2" />
                    </span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>
        )}

        {/* Suggested Prompts */}
        {messages.length === 0 && (
          <div className="px-5 py-3 max-w-lg mx-auto">
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
              {suggestedPrompts.map((prompt, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setChatInput(prompt)}
                  className="shrink-0 px-3 py-1.5 text-[13px] bg-secondary/60 hover:bg-secondary rounded-full text-muted-foreground hover:text-foreground transition-sleek"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Chat Input */}
        <div className="px-5 pb-5 pt-2 max-w-lg mx-auto">
          <form onSubmit={handleChatSubmit} className="flex items-center gap-2.5">
            <div className="flex-1 relative">
              <Input
                value={chatInput}
                onChange={handleInputChange}
                placeholder="Ask about your portfolio..."
                className="h-11 bg-secondary/60 border-0 rounded-xl pl-4 pr-4 text-[15px] placeholder:text-muted-foreground/60"
                disabled={isThinking}
              />
            </div>
            <Button
              type="submit"
              size="icon"
              className="h-11 w-11 rounded-xl bg-foreground text-background hover:bg-foreground/90 transition-sleek shrink-0"
              disabled={!chatInput?.trim() || isThinking}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 10.5L12 3m0 0l7.5 7.5M12 3v18" />
              </svg>
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
