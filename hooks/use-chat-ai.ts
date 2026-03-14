// Custom hook for AI chat using Vercel AI SDK v5
'use client'

import { useState, useCallback, FormEvent } from 'react'
import { useChat as useVercelChat } from '@ai-sdk/react'
import { DefaultChatTransport } from 'ai'

export type ChatEngine = 'reading' | 'investing' | 'fitness' | 'general'

interface UseChatAIOptions {
  engine: ChatEngine
  contextId?: string
  onError?: (error: Error) => void
}

export function useChatAI({ engine, contextId, onError }: UseChatAIOptions) {
  const [input, setInput] = useState('')

  const chat = useVercelChat({
    transport: new DefaultChatTransport({
      api: '/api/chat',
      body: {
        engine,
        contextId,
      },
    }),
    onError: (error) => {
      console.error('Chat error:', error)
      onError?.(error)
    },
  })

  const isLoading = chat.status === 'submitted' || chat.status === 'streaming'

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setInput(e.target.value)
  }, [])

  const handleSubmit = useCallback(async (e?: FormEvent) => {
    e?.preventDefault()
    if (!input.trim()) return
    const text = input.trim()
    setInput('')
    await chat.sendMessage({ text })
  }, [input, chat])

  return {
    messages: chat.messages ?? [],
    input,
    setInput,
    handleSubmit,
    handleInputChange,
    isLoading,
    error: chat.error,
    reload: chat.regenerate,
    stop: chat.stop,
    sendMessage: chat.sendMessage,
  }
}
