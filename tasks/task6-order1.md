# Task 6: Claude Client Wrapper

**Order**: 1 (Client Configuration)  
**Parallel With**: task4-order1, task5-order1, task7-order1  
**Dependencies**: Order 0 complete (project exists, env vars defined)  
**Estimated Complexity**: Medium

---

## Objective

Create a Claude client wrapper for AI interactions using the Anthropic SDK, supporting both standard and streaming responses.

---

## Requirements

### Functional Requirements

1. Standard chat completion function
2. Streaming chat function for real-time UI
3. JSON parsing helper for structured outputs
4. Error handling with retries
5. Token usage tracking (optional)

### Non-Functional Requirements

1. Type-safe message handling
2. Consistent error messages
3. Compatible with Vercel AI SDK for streaming

---

## Implementation Steps

### Step 1: Install Dependencies

```bash
npm install @anthropic-ai/sdk ai @ai-sdk/anthropic
```

### Step 2: Create Claude Client

Create `lib/claude.ts`:

```typescript
// lib/claude.ts
import Anthropic from '@anthropic-ai/sdk';

// Model constant - single source of truth per ADR-001
export const CLAUDE_MODEL = 'claude-sonnet-4-20250514';

// Initialize client
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export type Message = {
  role: 'user' | 'assistant';
  content: string;
};

export type ChatParams = {
  system: string;
  messages: Message[];
  maxTokens?: number;
  temperature?: number;
};

export type ChatResponse = {
  content: string;
  usage: {
    inputTokens: number;
    outputTokens: number;
  };
};

/**
 * Standard chat completion
 * Use for non-streaming responses (background jobs, API routes)
 */
export async function chat(params: ChatParams): Promise<ChatResponse> {
  const { system, messages, maxTokens = 4000, temperature = 0.7 } = params;

  try {
    const response = await anthropic.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: maxTokens,
      temperature,
      system,
      messages: messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
    });

    const textContent = response.content.find((block) => block.type === 'text');
    const content = textContent?.type === 'text' ? textContent.text : '';

    return {
      content,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
    };
  } catch (error) {
    if (error instanceof Anthropic.APIError) {
      throw new Error(`Claude API error: ${error.message} (${error.status})`);
    }
    throw error;
  }
}

/**
 * Chat with automatic JSON parsing
 * Use when expecting structured JSON output
 */
export async function chatJSON<T>(params: ChatParams): Promise<{ data: T; usage: ChatResponse['usage'] }> {
  const response = await chat({
    ...params,
    temperature: params.temperature ?? 0.3, // Lower temp for structured output
  });

  try {
    // Try to extract JSON from the response
    const jsonMatch = response.content.match(/```json\n?([\s\S]*?)\n?```/);
    const jsonString = jsonMatch ? jsonMatch[1] : response.content;
    
    const data = JSON.parse(jsonString.trim()) as T;
    return { data, usage: response.usage };
  } catch (parseError) {
    throw new Error(`Failed to parse JSON response: ${response.content.substring(0, 200)}...`);
  }
}

/**
 * Streaming chat
 * Use for real-time UI updates (chat interface)
 */
export async function streamChat(params: ChatParams) {
  const { system, messages, maxTokens = 4000, temperature = 0.7 } = params;

  return anthropic.messages.stream({
    model: CLAUDE_MODEL,
    max_tokens: maxTokens,
    temperature,
    system,
    messages: messages.map((m) => ({
      role: m.role,
      content: m.content,
    })),
  });
}

/**
 * Get streaming response as async iterator
 * Useful for processing chunks
 */
export async function* streamChatIterator(params: ChatParams): AsyncGenerator<string> {
  const stream = await streamChat(params);

  for await (const event of stream) {
    if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
      yield event.delta.text;
    }
  }
}

// Export the raw client for advanced use cases
export { anthropic };
```

### Step 3: Create Vercel AI SDK Integration

Create `lib/claude-ai-sdk.ts`:

```typescript
// lib/claude-ai-sdk.ts
// Integration with Vercel AI SDK for streaming in Next.js routes
import { anthropic } from '@ai-sdk/anthropic';
import { streamText, generateText } from 'ai';
import { CLAUDE_MODEL } from './claude';

export type AIMessage = {
  role: 'user' | 'assistant' | 'system';
  content: string;
};

/**
 * Stream text using Vercel AI SDK
 * Returns a response that can be directly returned from API routes
 */
export async function streamAIResponse(params: {
  system: string;
  messages: AIMessage[];
  maxTokens?: number;
  temperature?: number;
}) {
  const { system, messages, maxTokens = 4000, temperature = 0.7 } = params;

  return streamText({
    model: anthropic(CLAUDE_MODEL),
    system,
    messages,
    maxTokens,
    temperature,
  });
}

/**
 * Generate text (non-streaming) using Vercel AI SDK
 */
export async function generateAIResponse(params: {
  system: string;
  messages: AIMessage[];
  maxTokens?: number;
  temperature?: number;
}) {
  const { system, messages, maxTokens = 4000, temperature = 0.7 } = params;

  const result = await generateText({
    model: anthropic(CLAUDE_MODEL),
    system,
    messages,
    maxTokens,
    temperature,
  });

  return {
    content: result.text,
    usage: {
      inputTokens: result.usage.promptTokens,
      outputTokens: result.usage.completionTokens,
    },
  };
}

// Re-export for convenience
export { anthropic };
```

### Step 4: Create Prompt Loader Utility

Create `lib/prompts.ts`:

```typescript
// lib/prompts.ts
import { readFileSync } from 'fs';
import { join } from 'path';
import * as yaml from 'yaml';

export type PromptConfig = {
  name: string;
  version: string;
  model: string;
  temperature: number;
  system_prompt: string;
  user_prompt_template: string;
};

// Cache for loaded prompts
const promptCache = new Map<string, PromptConfig>();

/**
 * Load a prompt configuration from YAML file
 * @param engine - The engine (cognitive, investment, fitness)
 * @param promptName - The prompt file name (without .yaml)
 */
export function loadPrompt(engine: string, promptName: string): PromptConfig {
  const cacheKey = `${engine}/${promptName}`;
  
  if (promptCache.has(cacheKey)) {
    return promptCache.get(cacheKey)!;
  }

  const promptPath = join(process.cwd(), 'prompts', engine, `${promptName}.yaml`);
  
  try {
    const fileContent = readFileSync(promptPath, 'utf-8');
    const config = yaml.parse(fileContent) as PromptConfig;
    promptCache.set(cacheKey, config);
    return config;
  } catch (error) {
    throw new Error(`Failed to load prompt: ${promptPath}`);
  }
}

/**
 * Render a prompt template with variables
 * Replaces {{variable}} with provided values
 */
export function renderPrompt(template: string, variables: Record<string, string>): string {
  let rendered = template;
  
  for (const [key, value] of Object.entries(variables)) {
    const placeholder = `{{${key}}}`;
    rendered = rendered.replaceAll(placeholder, value);
  }
  
  // Check for unreplaced variables
  const unreplaced = rendered.match(/\{\{(\w+)\}\}/g);
  if (unreplaced) {
    console.warn(`Unreplaced prompt variables: ${unreplaced.join(', ')}`);
  }
  
  return rendered;
}

/**
 * Load and render a prompt in one call
 */
export function getPrompt(
  engine: string,
  promptName: string,
  systemVars: Record<string, string> = {},
  userVars: Record<string, string> = {}
): { system: string; userPrompt: string; config: PromptConfig } {
  const config = loadPrompt(engine, promptName);
  
  return {
    system: renderPrompt(config.system_prompt, systemVars),
    userPrompt: renderPrompt(config.user_prompt_template, userVars),
    config,
  };
}

// Install yaml package
// npm install yaml
```

### Step 5: Install YAML Parser

```bash
npm install yaml
```

### Step 6: Create Index Export

Create `lib/ai/index.ts`:

```typescript
// lib/ai/index.ts
export { chat, chatJSON, streamChat, streamChatIterator, CLAUDE_MODEL } from '../claude';
export { streamAIResponse, generateAIResponse } from '../claude-ai-sdk';
export { loadPrompt, renderPrompt, getPrompt } from '../prompts';
export type { Message, ChatParams, ChatResponse } from '../claude';
export type { PromptConfig } from '../prompts';
```

---

## Output Files

| File | Purpose |
|------|---------|
| `lib/claude.ts` | Main Claude client wrapper |
| `lib/claude-ai-sdk.ts` | Vercel AI SDK integration |
| `lib/prompts.ts` | Prompt loading and rendering |
| `lib/ai/index.ts` | Barrel export |

---

## Verification

```typescript
// Test basic chat
import { chat, chatJSON, CLAUDE_MODEL } from '@/lib/claude';

async function testChat() {
  // Test standard chat
  const response = await chat({
    system: 'You are a helpful assistant.',
    messages: [{ role: 'user', content: 'Say hello in 5 words.' }],
  });
  console.log('Response:', response.content);
  console.log('Tokens:', response.usage);

  // Test JSON chat
  const jsonResponse = await chatJSON<{ greeting: string }>({
    system: 'You are a JSON-only assistant. Always respond with valid JSON.',
    messages: [{ role: 'user', content: 'Return a JSON object with a greeting field.' }],
  });
  console.log('JSON:', jsonResponse.data);
}

// Test streaming (in API route)
import { streamAIResponse } from '@/lib/claude-ai-sdk';

export async function POST(req: Request) {
  const result = await streamAIResponse({
    system: 'You are a helpful assistant.',
    messages: [{ role: 'user', content: 'Tell me a short story.' }],
  });
  
  return result.toDataStreamResponse();
}
```

---

## Acceptance Criteria

- [ ] `chat()` function returns content and token usage
- [ ] `chatJSON()` function parses JSON responses correctly
- [ ] `streamChat()` returns streaming response
- [ ] Vercel AI SDK integration works for API routes
- [ ] Prompt loader reads YAML files
- [ ] Template rendering replaces all variables
- [ ] Error handling provides clear messages
- [ ] No TypeScript errors

---

## Notes

- Using `claude-sonnet-4-20250514` as per ADR-001 (Claude only)
- Temperature defaults: 0.7 for creative, 0.3 for structured
- The prompt YAML files will be created in Order 5 (task18-order5)
- Vercel AI SDK provides the streaming format Next.js expects
- Token usage is tracked for cost monitoring (optional)
