'use client'

import React from "react"
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useChatAI, type ChatEngine } from '@/hooks/use-chat-ai'
import { getMessageText } from '@/lib/chat-helpers'

const navItems = [
  { 
    href: '/app/home', 
    label: 'Home',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
      </svg>
    )
  },
  { 
    href: '/app/reading', 
    label: 'Reading',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
      </svg>
    )
  },
  { 
    href: '/app/investing', 
    label: 'Invest',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941" />
      </svg>
    )
  },
  { 
    href: '/app/fitness', 
    label: 'Fitness',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
      </svg>
    )
  },
  { 
    href: '/app/profile', 
    label: 'Profile',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
      </svg>
    )
  },
]

function ChatPanel({ 
  engine, 
  isOpen, 
  onOpenChange 
}: { 
  engine: ChatEngine
  isOpen: boolean
  onOpenChange: (open: boolean) => void
}) {
  const {
    messages,
    input,
    handleSubmit,
    handleInputChange,
    isLoading,
  } = useChatAI({ engine })

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetTrigger asChild>
        <div className="max-w-lg mx-auto">
          <button 
            type="button"
            className="w-full flex items-center gap-3 glass rounded-2xl px-5 py-4 shadow-lg hover:shadow-xl transition-sleek"
            data-track="chat_panel_open"
            data-event-props={JSON.stringify({ engine })}
          >
            <div className="w-9 h-9 rounded-full bg-foreground flex items-center justify-center shrink-0">
              <svg className="w-4 h-4 text-background" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
              </svg>
            </div>
            <span className="text-muted-foreground text-left flex-1 text-[15px]">Ask anything...</span>
          </button>
        </div>
      </SheetTrigger>
      <SheetContent side="bottom" className="h-[85vh] rounded-t-[2rem] border-t border-border/50 bg-background/95 backdrop-blur-xl">
        <SheetHeader className="pb-4 border-b border-border/50">
          <div className="flex items-center justify-between">
            <div>
              <SheetTitle className="text-foreground text-left text-lg">Chat</SheetTitle>
              <p className="text-sm text-muted-foreground mt-0.5">
                {engine === 'general' ? 'General' : engine.charAt(0).toUpperCase() + engine.slice(1)} assistant
              </p>
            </div>
            <button 
              type="button"
              onClick={() => onOpenChange(false)}
              className="w-8 h-8 rounded-full bg-secondary/80 flex items-center justify-center text-muted-foreground hover:text-foreground transition-sleek"
              data-track="chat_panel_close"
              data-event-props={JSON.stringify({ engine })}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </SheetHeader>
        
        <ScrollArea className="flex-1 h-[calc(85vh-180px)] py-6">
          <div className="space-y-4 pr-4">
            {messages.length === 0 && (
              <div className="text-center py-20 animate-fade-in">
                <div className="w-14 h-14 rounded-full bg-secondary/60 mx-auto mb-4 flex items-center justify-center">
                  <svg className="w-6 h-6 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
                  </svg>
                </div>
                <p className="text-muted-foreground text-[15px]">
                  Start a conversation
                </p>
              </div>
            )}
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
                    'max-w-[85%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed',
                    msg.role === 'user'
                      ? 'bg-foreground text-background'
                      : 'bg-secondary/80 text-foreground'
                  )}
                >
                  {getMessageText(msg)}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start animate-message-in">
                <div className="bg-secondary/80 rounded-2xl px-5 py-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 bg-muted-foreground/60 rounded-full animate-pulse-dot" />
                    <span className="w-2 h-2 bg-muted-foreground/60 rounded-full animate-pulse-dot-delay-1" />
                    <span className="w-2 h-2 bg-muted-foreground/60 rounded-full animate-pulse-dot-delay-2" />
                  </span>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        <div className="absolute bottom-0 left-0 right-0 p-4 bg-background/95 backdrop-blur-xl border-t border-border/50">
          <form onSubmit={handleSubmit} className="flex items-center gap-3">
            <Input
              value={input}
              onChange={handleInputChange}
              placeholder="Type your message..."
              className="flex-1 h-12 bg-secondary/60 border-0 rounded-xl px-4 text-[15px] placeholder:text-muted-foreground/70"
              disabled={isLoading}
            />
            <Button
              type="submit"
              size="icon"
              className="h-12 w-12 rounded-xl bg-foreground text-background hover:bg-foreground/90 transition-sleek"
              disabled={!input?.trim() || isLoading}
              data-track="chat_submit"
              data-event-props={JSON.stringify({ engine })}
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
              </svg>
            </Button>
          </form>
        </div>
      </SheetContent>
    </Sheet>
  )
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [chatOpen, setChatOpen] = React.useState(false)

  // Reading and Investing have native chat, others use popup
  const hasNativeChat = pathname.includes('reading') || pathname.includes('investing')

  const getCurrentEngine = (): ChatEngine => {
    if (pathname.includes('reading')) return 'reading'
    if (pathname.includes('investing')) return 'investing'
    if (pathname.includes('fitness')) return 'fitness'
    return 'general'
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Main Content */}
      <main className={cn(
        "flex-1 overflow-auto",
        hasNativeChat ? "pb-20" : "pb-36"
      )}>
        {children}
      </main>

      {/* Persistent Chat Input - Only for pages without native chat */}
      {!hasNativeChat && (
        <div className="fixed bottom-20 left-0 right-0 z-40 px-4 py-3">
          <ChatPanel 
            engine={getCurrentEngine()} 
            isOpen={chatOpen} 
            onOpenChange={setChatOpen} 
          />
        </div>
      )}

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-card/80 backdrop-blur-2xl border-t border-border/50">
        <div className="flex items-center justify-around h-20 max-w-lg mx-auto px-2">
          {navItems.map((item) => {
            const isActive = pathname === item.href
            
            return (
              <Link
                key={item.href}
                href={item.href}
                data-track="nav_click"
                data-event-props={JSON.stringify({ target: item.href, label: item.label })}
                className={cn(
                  'flex flex-col items-center justify-center h-full w-16 transition-sleek',
                  isActive 
                    ? 'text-foreground' 
                    : 'text-muted-foreground/70 hover:text-foreground'
                )}
              >
                <div className={cn(
                  "transition-sleek",
                  isActive && "scale-110"
                )}>
                  {item.icon}
                </div>
                <span className={cn(
                  "text-[10px] mt-1.5 font-medium tracking-wide transition-sleek",
                  isActive ? "opacity-100" : "opacity-70"
                )}>{item.label}</span>
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
