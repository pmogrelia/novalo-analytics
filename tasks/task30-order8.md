# Task 30: Chat Interface Component

**Order**: 8 (UI Foundation)  
**Parallel With**: task28-order8, task29-order8, task31-order8  
**Dependencies**: Order 7 complete (Chat API)  
**Estimated Complexity**: Medium

---

## Objective

Create the chat interface component that provides real-time streaming conversation with the AI across all three engines.

---

## Requirements

### Functional Requirements

1. Message list with user/assistant styling
2. Input field with submit
3. Streaming response display
4. Loading indicator during response
5. Auto-scroll to bottom
6. Clear conversation button

### Non-Functional Requirements

1. Smooth streaming updates
2. Mobile keyboard handling
3. Accessible markup

---

## Implementation

### Step 1: Create Chat Hook

Create `hooks/useChat.ts`:

```tsx
// hooks/useChat.ts
'use client';

import { useChat as useAIChat } from 'ai/react';
import { useCallback, useEffect, useRef } from 'react';
import type { Engine } from '@/db/types';

type UseChatOptions = {
  engine: Engine;
  contextId?: string;
  onError?: (error: Error) => void;
};

export function useNovaloChat({ engine, contextId, onError }: UseChatOptions) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const { 
    messages, 
    input, 
    handleInputChange, 
    handleSubmit, 
    isLoading,
    error,
    setMessages,
    reload,
    stop,
  } = useAIChat({
    api: '/api/chat',
    body: {
      engine,
      contextId,
    },
    onError: (err) => {
      console.error('Chat error:', err);
      onError?.(err);
    },
  });

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Clear conversation
  const clearChat = useCallback(async () => {
    try {
      await fetch('/api/chat/clear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ engine }),
      });
      setMessages([]);
    } catch (err) {
      console.error('Failed to clear chat:', err);
    }
  }, [engine, setMessages]);

  return {
    messages,
    input,
    handleInputChange,
    handleSubmit,
    isLoading,
    error,
    clearChat,
    scrollRef,
    reload,
    stop,
  };
}
```

### Step 2: Create Message Component

Create `components/chat/Message.tsx`:

```tsx
// components/chat/Message.tsx
import { cn } from '@/lib/utils';
import { User, Bot } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

type MessageProps = {
  role: 'user' | 'assistant';
  content: string;
  isStreaming?: boolean;
};

export function Message({ role, content, isStreaming }: MessageProps) {
  const isUser = role === 'user';

  return (
    <div className={cn(
      'flex gap-3 p-4',
      isUser ? 'bg-muted/50' : 'bg-background'
    )}>
      {/* Avatar */}
      <div className={cn(
        'flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center',
        isUser ? 'bg-primary text-primary-foreground' : 'bg-muted'
      )}>
        {isUser ? (
          <User className="h-4 w-4" />
        ) : (
          <Bot className="h-4 w-4" />
        )}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        <div className="font-medium text-sm mb-1">
          {isUser ? 'You' : 'Novalo'}
        </div>
        <div className={cn(
          'prose prose-sm dark:prose-invert max-w-none',
          'prose-p:leading-relaxed prose-pre:p-0'
        )}>
          <ReactMarkdown>{content}</ReactMarkdown>
          {isStreaming && (
            <span className="inline-block w-2 h-4 bg-foreground/50 animate-pulse ml-1" />
          )}
        </div>
      </div>
    </div>
  );
}
```

### Step 3: Create Chat Input Component

Create `components/chat/ChatInput.tsx`:

```tsx
// components/chat/ChatInput.tsx
'use client';

import { FormEvent, KeyboardEvent, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Send, Square } from 'lucide-react';
import { cn } from '@/lib/utils';

type ChatInputProps = {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onSubmit: (e: FormEvent) => void;
  onStop?: () => void;
  isLoading?: boolean;
  placeholder?: string;
  className?: string;
};

export function ChatInput({
  value,
  onChange,
  onSubmit,
  onStop,
  isLoading,
  placeholder = 'Type a message...',
  className,
}: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [value]);

  // Handle Enter key (submit on Enter, newline on Shift+Enter)
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (value.trim() && !isLoading) {
        onSubmit(e as any);
      }
    }
  };

  return (
    <form onSubmit={onSubmit} className={cn('flex gap-2', className)}>
      <Textarea
        ref={textareaRef}
        value={value}
        onChange={onChange}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={isLoading}
        rows={1}
        className="min-h-[44px] max-h-[200px] resize-none"
      />
      {isLoading ? (
        <Button 
          type="button" 
          size="icon" 
          variant="outline"
          onClick={onStop}
          className="flex-shrink-0"
        >
          <Square className="h-4 w-4" />
          <span className="sr-only">Stop generating</span>
        </Button>
      ) : (
        <Button 
          type="submit" 
          size="icon"
          disabled={!value.trim()}
          className="flex-shrink-0"
        >
          <Send className="h-4 w-4" />
          <span className="sr-only">Send message</span>
        </Button>
      )}
    </form>
  );
}
```

### Step 4: Create Chat Interface Component

Create `components/chat/ChatInterface.tsx`:

```tsx
// components/chat/ChatInterface.tsx
'use client';

import { useNovaloChat } from '@/hooks/useChat';
import { Message } from './Message';
import { ChatInput } from './ChatInput';
import { Button } from '@/components/ui/button';
import { Trash2, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Engine } from '@/db/types';

type ChatInterfaceProps = {
  engine: Engine;
  contextId?: string;
  placeholder?: string;
  welcomeMessage?: string;
  className?: string;
};

export function ChatInterface({
  engine,
  contextId,
  placeholder,
  welcomeMessage = 'Ask me anything about this topic...',
  className,
}: ChatInterfaceProps) {
  const {
    messages,
    input,
    handleInputChange,
    handleSubmit,
    isLoading,
    error,
    clearChat,
    scrollRef,
    stop,
  } = useNovaloChat({ engine, contextId });

  return (
    <div className={cn('flex flex-col h-full', className)}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b">
        <span className="text-sm font-medium">Chat</span>
        {messages.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={clearChat}
            className="h-8 px-2"
          >
            <Trash2 className="h-4 w-4 mr-1" />
            Clear
          </Button>
        )}
      </div>

      {/* Messages */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto"
      >
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full p-4">
            <p className="text-sm text-muted-foreground text-center">
              {welcomeMessage}
            </p>
          </div>
        ) : (
          <div className="divide-y">
            {messages.map((message, index) => (
              <Message
                key={message.id || index}
                role={message.role as 'user' | 'assistant'}
                content={message.content}
                isStreaming={isLoading && index === messages.length - 1 && message.role === 'assistant'}
              />
            ))}
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2 p-4 text-destructive text-sm">
            <AlertCircle className="h-4 w-4" />
            {error.message || 'Something went wrong'}
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t p-4">
        <ChatInput
          value={input}
          onChange={handleInputChange}
          onSubmit={handleSubmit}
          onStop={stop}
          isLoading={isLoading}
          placeholder={placeholder}
        />
      </div>
    </div>
  );
}
```

### Step 5: Install Dependencies

```bash
npm install react-markdown ai
```

### Step 6: Create Chat Index Export

Create `components/chat/index.ts`:

```typescript
// components/chat/index.ts
export { ChatInterface } from './ChatInterface';
export { ChatInput } from './ChatInput';
export { Message } from './Message';
```

---

## Output Files

| File | Purpose |
|------|---------|
| `hooks/useChat.ts` | Chat hook wrapper |
| `components/chat/Message.tsx` | Single message display |
| `components/chat/ChatInput.tsx` | Input with submit |
| `components/chat/ChatInterface.tsx` | Full chat interface |
| `components/chat/index.ts` | Barrel export |

---

## Usage Example

```tsx
import { ChatInterface } from '@/components/chat';

export default function CognitiveChatPage() {
  return (
    <div className="h-[600px]">
      <ChatInterface
        engine="cognitive"
        contextId={sessionId}
        placeholder="Ask about this concept..."
        welcomeMessage="What would you like to know about this mental model?"
      />
    </div>
  );
}
```

---

## Acceptance Criteria

- [ ] Messages display with user/assistant styling
- [ ] Streaming responses show cursor
- [ ] Auto-scroll on new messages
- [ ] Enter submits, Shift+Enter adds newline
- [ ] Stop button stops generation
- [ ] Clear button clears conversation
- [ ] Error messages display
- [ ] Mobile keyboard doesn't overlap
