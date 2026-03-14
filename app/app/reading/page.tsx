'use client'

import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Spinner } from '@/components/ui/spinner'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import type { ReadingSourceType } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useChatAI } from '@/hooks/use-chat-ai'
import { getMessageText } from '@/lib/chat-helpers'

interface BookDoc {
  id: string
  user_id: string
  title: string
  author?: string | null
  source_type: ReadingSourceType
  progress: number
  created_at: string
  status: string
}

export default function ReadingPage() {
  const [docs, setDocs] = useState<BookDoc[]>([])
  const [loading, setLoading] = useState(true)
  const [isUploadOpen, setIsUploadOpen] = useState(false)
  const [uploadType, setUploadType] = useState<ReadingSourceType>('text')
  const [uploadTitle, setUploadTitle] = useState('')
  const [uploadAuthor, setUploadAuthor] = useState('')
  const [uploadContent, setUploadContent] = useState('')
  const [uploadUrl, setUploadUrl] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState('')
  
  // Active reading context
  const [activeDocId, setActiveDocId] = useState<string | null>(null)
  const activeDoc = docs.find(d => d.id === activeDocId)
  
  // AI Chat
  const {
    messages,
    input: chatInput,
    setInput: setChatInput,
    handleSubmit: handleChatSubmit,
    handleInputChange,
    isLoading: isThinking,
  } = useChatAI({ engine: 'reading', contextId: activeDocId || undefined })
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Fetch books on mount
  useEffect(() => {
    fetchBooks()
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const fetchBooks = async () => {
    try {
      setLoading(true)
      const res = await fetch('/api/reading')
      const json = await res.json()
      
      if (json.data) {
        setDocs(json.data)
      }
    } catch (err) {
      console.error('Failed to fetch books:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleUpload = async () => {
    if (!uploadTitle.trim()) {
      setError('Please enter a title')
      return
    }
    
    if (uploadType === 'text' && !uploadContent.trim()) {
      setError('Please enter some content')
      return
    }
    
    setError('')
    setIsUploading(true)
    
    try {
      const res = await fetch('/api/reading', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: uploadTitle,
          author: uploadAuthor || null,
          content: uploadContent || 'Content placeholder for URL/file upload',
        }),
      })
      
      const json = await res.json()
      
      if (res.ok && json.data) {
        setDocs(prev => [json.data, ...prev])
        setIsUploadOpen(false)
        setUploadTitle('')
        setUploadAuthor('')
        setUploadContent('')
        setUploadUrl('')
      } else {
        setError(json.error || 'Failed to add book')
      }
    } catch (err) {
      console.error('Upload error:', err)
      setError('Failed to add book')
    } finally {
      setIsUploading(false)
    }
  }

  const handleDeleteDoc = async (id: string) => {
    try {
      const res = await fetch(`/api/reading/${id}`, { method: 'DELETE' })
      
      if (res.ok) {
        setDocs(prev => prev.filter(d => d.id !== id))
        if (activeDocId === id) setActiveDocId(null)
      }
    } catch (err) {
      console.error('Delete error:', err)
    }
  }

  const suggestedPrompts = [
    "Summarize the key ideas",
    "What are the main takeaways?",
    "How can I apply this?",
    "Connect this to other concepts"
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
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">Reading</h1>
              <p className="text-muted-foreground text-sm mt-0.5">{docs.length} in your library</p>
            </div>
            
            <Dialog open={isUploadOpen} onOpenChange={setIsUploadOpen}>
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
                  <DialogTitle className="text-foreground">Add to library</DialogTitle>
                  <DialogDescription className="text-muted-foreground">
                    Upload a document or paste text
                  </DialogDescription>
                </DialogHeader>
                
                {error && (
                  <div className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">
                    {error}
                  </div>
                )}
                
                <Tabs value={uploadType} onValueChange={(v) => setUploadType(v as ReadingSourceType)} className="mt-4">
                  <TabsList className="grid w-full grid-cols-4 bg-secondary/60 rounded-xl p-1 h-10">
                    <TabsTrigger value="pdf" className="rounded-lg text-xs data-[state=active]:bg-card data-[state=active]:shadow-sm">PDF</TabsTrigger>
                    <TabsTrigger value="epub" className="rounded-lg text-xs data-[state=active]:bg-card data-[state=active]:shadow-sm">EPUB</TabsTrigger>
                    <TabsTrigger value="url" className="rounded-lg text-xs data-[state=active]:bg-card data-[state=active]:shadow-sm">URL</TabsTrigger>
                    <TabsTrigger value="text" className="rounded-lg text-xs data-[state=active]:bg-card data-[state=active]:shadow-sm">Text</TabsTrigger>
                  </TabsList>
                  
                  <div className="mt-5 space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="title" className="text-foreground text-sm font-medium">Title</Label>
                      <Input
                        id="title"
                        placeholder="Enter title"
                        value={uploadTitle}
                        onChange={(e) => setUploadTitle(e.target.value)}
                        className="h-11 bg-secondary/60 border-0 rounded-xl text-[15px]"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="author" className="text-foreground text-sm font-medium">Author (optional)</Label>
                      <Input
                        id="author"
                        placeholder="Author name"
                        value={uploadAuthor}
                        onChange={(e) => setUploadAuthor(e.target.value)}
                        className="h-11 bg-secondary/60 border-0 rounded-xl text-[15px]"
                      />
                    </div>
                    
                    <TabsContent value="pdf" className="mt-0">
                      <div className="border-2 border-dashed border-border/60 rounded-2xl p-8 text-center cursor-pointer hover:border-foreground/20 transition-sleek">
                        <svg className="w-8 h-8 text-muted-foreground/60 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m6.75 12l-3-3m0 0l-3 3m3-3v6m-1.5-15H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                        </svg>
                        <p className="text-sm text-muted-foreground">PDF upload coming soon</p>
                      </div>
                    </TabsContent>
                    
                    <TabsContent value="epub" className="mt-0">
                      <div className="border-2 border-dashed border-border/60 rounded-2xl p-8 text-center cursor-pointer hover:border-foreground/20 transition-sleek">
                        <svg className="w-8 h-8 text-muted-foreground/60 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
                        </svg>
                        <p className="text-sm text-muted-foreground">EPUB upload coming soon</p>
                      </div>
                    </TabsContent>
                    
                    <TabsContent value="url" className="mt-0">
                      <div className="space-y-2">
                        <Label htmlFor="url" className="text-foreground text-sm font-medium">Link</Label>
                        <Input
                          id="url"
                          type="url"
                          placeholder="https://..."
                          value={uploadUrl}
                          onChange={(e) => setUploadUrl(e.target.value)}
                          className="h-11 bg-secondary/60 border-0 rounded-xl text-[15px]"
                        />
                        <p className="text-xs text-muted-foreground">URL parsing coming soon</p>
                      </div>
                    </TabsContent>
                    
                    <TabsContent value="text" className="mt-0">
                      <textarea
                        placeholder="Paste your text content here..."
                        value={uploadContent}
                        onChange={(e) => setUploadContent(e.target.value)}
                        className="w-full h-32 px-4 py-3 text-[15px] rounded-xl bg-secondary/60 border-0 resize-none focus:outline-none focus:ring-2 focus:ring-ring/50"
                      />
                    </TabsContent>
                  </div>
                </Tabs>
                
                <DialogFooter className="mt-5 gap-2">
                  <Button 
                    variant="outline" 
                    onClick={() => setIsUploadOpen(false)} 
                    className="bg-transparent border-border/60 rounded-xl h-10"
                  >
                    Cancel
                  </Button>
                  <Button 
                    onClick={handleUpload}
                    disabled={!uploadTitle.trim() || isUploading}
                    className="bg-foreground text-background hover:bg-foreground/90 rounded-xl h-10 px-5"
                  >
                    {isUploading ? <Spinner className="h-4 w-4" /> : 'Add'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </header>

          {/* Empty State */}
          {docs.length === 0 && (
            <div className="text-center py-16">
              <div className="w-16 h-16 rounded-2xl bg-secondary/60 mx-auto mb-4 flex items-center justify-center">
                <svg className="w-8 h-8 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
                </svg>
              </div>
              <h3 className="font-medium text-foreground mb-1">No books yet</h3>
              <p className="text-sm text-muted-foreground mb-4">Add your first book to start learning</p>
              <Button onClick={() => setIsUploadOpen(true)} className="rounded-xl">
                Add book
              </Button>
            </div>
          )}

          {/* Library */}
          {docs.length > 0 && (
            <section>
              <h2 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                Library
              </h2>
              
              <div className="space-y-2.5">
                {docs.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setActiveDocId(activeDocId === doc.id ? null : doc.id)}
                    className={cn(
                      "w-full text-left card-sleek rounded-2xl p-4 transition-sleek",
                      activeDocId === doc.id && "ring-2 ring-foreground/10"
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-secondary/80 flex items-center justify-center shrink-0">
                        <svg className="w-4 h-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
                        </svg>
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-foreground text-[15px] truncate">{doc.title}</h3>
                        {doc.author && (
                          <p className="text-sm text-muted-foreground truncate">{doc.author}</p>
                        )}
                        <div className="flex items-center gap-2.5 mt-2">
                          <Progress value={doc.progress} className="h-1 flex-1 bg-secondary/80" />
                          <span className="text-[11px] text-muted-foreground font-medium">{doc.progress}%</span>
                        </div>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <button type="button" className="w-7 h-7 rounded-lg hover:bg-secondary/80 flex items-center justify-center text-muted-foreground transition-sleek">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.75a.75.75 0 110-1.5.75.75 0 010 1.5zM12 12.75a.75.75 0 110-1.5.75.75 0 010 1.5zM12 18.75a.75.75 0 110-1.5.75.75 0 010 1.5z" />
                            </svg>
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="rounded-xl border-border/50">
                          <DropdownMenuItem className="text-destructive text-sm" onClick={(e) => { e.stopPropagation(); handleDeleteDoc(doc.id) }}>
                            Remove
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </button>
                ))}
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
                placeholder={activeDoc ? `Ask about "${activeDoc.title}"...` : "Ask about your readings..."}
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
