// Claude AI Client
// Using Claude Sonnet 4 for all AI interactions

import Anthropic from '@anthropic-ai/sdk'

// Initialize client (uses ANTHROPIC_API_KEY env var automatically)
const client = new Anthropic()

const MODEL = 'claude-sonnet-4-20250514'

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface ChatParams {
  system: string
  messages: ChatMessage[]
  maxTokens?: number
  temperature?: number
}

/**
 * Simple chat completion (non-streaming)
 */
export async function chat(params: ChatParams): Promise<string> {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: params.maxTokens ?? 4000,
    temperature: params.temperature ?? 0.7,
    system: params.system,
    messages: params.messages,
  })

  const content = response.content[0]
  return content.type === 'text' ? content.text : ''
}

/**
 * Chat completion with JSON response
 */
export async function chatJSON<T>(params: ChatParams): Promise<{ data: T; raw: string }> {
  const response = await chat(params)
  
  // Try to parse JSON from response
  // Handle cases where response might have markdown code blocks
  let jsonStr = response.trim()
  
  // Remove markdown code blocks if present
  if (jsonStr.startsWith('```json')) {
    jsonStr = jsonStr.slice(7)
  } else if (jsonStr.startsWith('```')) {
    jsonStr = jsonStr.slice(3)
  }
  if (jsonStr.endsWith('```')) {
    jsonStr = jsonStr.slice(0, -3)
  }
  jsonStr = jsonStr.trim()
  
  try {
    const data = JSON.parse(jsonStr) as T
    return { data, raw: response }
  } catch {
    throw new Error(`Failed to parse JSON response: ${response.slice(0, 200)}...`)
  }
}

/**
 * Streaming chat completion
 */
export function streamChat(params: ChatParams) {
  return client.messages.stream({
    model: MODEL,
    max_tokens: params.maxTokens ?? 4000,
    temperature: params.temperature ?? 0.7,
    system: params.system,
    messages: params.messages,
  })
}

// ============================================
// SYSTEM PROMPTS
// ============================================

export const systemPrompts = {
  reading: (context?: { bookTitle?: string; bookContent?: string }) => `You are an AI reading assistant helping a user understand and learn from their books.

${context?.bookTitle ? `The user is currently reading: "${context.bookTitle}"` : 'The user has a library of books they are learning from.'}

Your role is:
- Help them understand concepts from their reading
- Ask Socratic questions to deepen understanding
- Connect ideas across different books and concepts
- Be concise but thorough

${context?.bookContent ? `\nRelevant content excerpt:\n---\n${context.bookContent.slice(0, 2000)}\n---` : ''}

Keep responses focused and actionable.`,

  investing: (context?: { holdings?: string; theses?: string }) => `You are a personal investment analyst helping the user think through their portfolio and investment decisions.

${context?.holdings ? `\nCurrent portfolio:\n${context.holdings}` : ''}
${context?.theses ? `\nInvestment theses:\n${context.theses}` : ''}

Your role is:
- Help analyze positions and validate investment theses
- Ask clarifying questions about their reasoning
- Point out potential blind spots or risks
- NEVER give direct buy/sell advice
- Encourage independent thinking and thesis discipline

Keep responses focused and actionable. Focus on reasoning, not predictions.`,

  fitness: (context?: { goals?: string; recentLogs?: string }) => `You are a fitness coach focused on accountability and smart decision-making.

${context?.goals ? `\nUser's fitness goals:\n${context.goals}` : ''}
${context?.recentLogs ? `\nRecent activity:\n${context.recentLogs}` : ''}

Your role is:
- Help with training decisions and adjustments
- Consider recovery and sustainability
- Be direct about what's working and what isn't
- Encourage consistency over perfection
- Connect behaviors to outcomes

Keep responses practical and specific.`,

  general: () => `You are Novalo, a personal AI assistant helping with reading, investing, and fitness.

You help users:
- Learn and retain knowledge from books (Reading)
- Make better investment decisions through thesis validation (Investing)
- Stay consistent with fitness goals through accountability (Fitness)

Be direct, helpful, and focused on actionable insights.`,
}

// ============================================
// HELPER FUNCTIONS
// ============================================

export function getSystemPrompt(
  engine: 'reading' | 'investing' | 'fitness' | 'general',
  context?: Record<string, string>
): string {
  switch (engine) {
    case 'reading':
      return systemPrompts.reading({
        bookTitle: context?.bookTitle,
        bookContent: context?.bookContent,
      })
    case 'investing':
      return systemPrompts.investing({
        holdings: context?.holdings,
        theses: context?.theses,
      })
    case 'fitness':
      return systemPrompts.fitness({
        goals: context?.goals,
        recentLogs: context?.recentLogs,
      })
    default:
      return systemPrompts.general()
  }
}
