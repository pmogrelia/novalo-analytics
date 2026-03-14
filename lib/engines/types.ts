// ============================================
// Engine Interface & Unified Types
// All three engines (reading, investing, fitness)
// follow the same shape for consistency.
// ============================================

import type { Json } from '@/db/types'

// ============================================
// UNIFIED ENGINE OUTPUT
// Every engine returns this top-level structure.
// UI can render any engine card without special-casing.
// ============================================

export interface EngineOutput {
  /** One-line summary for notification / card title */
  summary: string
  /** 1-3 actionable items for today */
  today_actions: string[]
  /** Optional warnings/alerts */
  flags: string[]
  /** Engine-specific payload */
  payload: ReadingPayload | InvestingPayload | FitnessPayload
}

// ============================================
// ENGINE-SPECIFIC PAYLOADS
// ============================================

export interface ReadingPayload {
  type: 'reading'
  concept_name: string
  content_slice: string
  challenges: ChallengesV1
  model_card?: string
  tomorrow_drill?: string
}

export interface InvestingPayload {
  type: 'investing'
  analysis: string
  risk_flags: RiskFlag[]
  questions: string[]
  market_data: MarketDataV1
  news_pack: NewsItem[]
}

export interface FitnessPayload {
  type: 'fitness'
  analysis: string
  on_track: string[]
  adjustments: string[]
}

// ============================================
// VERSIONED JSON SCHEMAS
// Include `v` for evolution without migrations.
// ============================================

/** Reading challenges - stored in learning_sessions.challenges */
export interface ChallengesV1 {
  v: 1
  explain: { question: string; hint?: string }
  apply: { question: string; scenario?: string }
  counter: { question: string }
}

/** Market data - stored in investment_briefings.market_data */
export interface MarketDataV1 {
  v: 1
  fetched_at: string
  quotes: QuoteSnapshot[]
  portfolio_value: number
  portfolio_change: number
  portfolio_change_percent: number
}

export interface QuoteSnapshot {
  symbol: string
  price: number
  change: number
  change_percent: number
  volume?: number
}

/** Risk flags in investment briefings */
export interface RiskFlag {
  symbol: string
  type: 'thesis_violation' | 'concentration' | 'volatility' | 'exit_trigger' | 'general'
  message: string
  severity: 'low' | 'medium' | 'high'
}

/** News item in daily pack */
export interface NewsItem {
  symbol: string
  headline: string
  summary: string
  url: string
  published_at?: string
}

// ============================================
// WORKOUT LOG DATA (canonical shape)
// Stored in fitness_logs.data where log_type = 'workout'
// ============================================

export interface WorkoutDataV1 {
  v: 1
  exercises: Array<{
    name: string
    sets: Array<{ reps: number; weight?: number }>
  }>
  duration_minutes: number
  notes?: string
}

/** Stored in fitness_logs.data where log_type = 'nutrition' */
export interface NutritionDataV1 {
  v: 1
  meals: Array<{
    name: string
    calories: number
    protein?: number
    carbs?: number
    fats?: number
  }>
  total_calories: number
  total_protein?: number
  notes?: string
}

// ============================================
// FITNESS STATUS OUTPUT (from daily job)
// ============================================

export interface FitnessStatusOutputV1 {
  v: 1
  analysis: string
  on_track: string[]
  adjustments: string[]
  today_actions: string[]
  flags: string[]
  summary: string
}

// ============================================
// STANDARDIZED MESSAGE SCHEMA
// Every message in conversations.messages
// must follow this shape for queryability.
// ============================================

export type MessageRole = 'user' | 'assistant' | 'tool'
export type MessageType = 'question' | 'decision' | 'summary' | 'log' | 'drill_response' | 'chat'

export interface Message {
  role: MessageRole
  ts: string // ISO timestamp
  type: MessageType
  refs: MessageRefs
  content: string
  structured?: Record<string, unknown>
  sources?: string[] // URLs when web search was used
}

export interface MessageRefs {
  book_id?: string
  session_id?: string
  symbol?: string
  briefing_id?: string
  goal_id?: string
}

/** Helper to create a standardized message */
export function createMessage(
  role: MessageRole,
  content: string,
  opts?: {
    type?: MessageType
    refs?: Partial<MessageRefs>
    structured?: Record<string, unknown>
    sources?: string[]
  }
): Message {
  return {
    role,
    ts: new Date().toISOString(),
    type: opts?.type ?? 'chat',
    refs: {
      book_id: opts?.refs?.book_id,
      session_id: opts?.refs?.session_id,
      symbol: opts?.refs?.symbol,
      briefing_id: opts?.refs?.briefing_id,
      goal_id: opts?.refs?.goal_id,
    },
    content,
    ...(opts?.structured && { structured: opts.structured }),
    ...(opts?.sources && { sources: opts.sources }),
  }
}

// ============================================
// /api/today RESPONSE SHAPE
// Single UX contract for the Home page.
// ============================================

export interface TodayResponse {
  mind: TodaySection | null
  body: TodaySection | null
  money: TodaySection | null
  flags: string[]
}

export interface TodaySection {
  title: string
  today_actions: string[]
  link: string
  status?: string
  meta?: Record<string, unknown>
}

// ============================================
// ENGINE INTERFACE
// Each engine does 4 things with the same shape.
// ============================================

export interface EngineContext {
  userId: string
  [key: string]: unknown
}

export interface EngineInterface {
  /** Collect state + conversations + latest outputs */
  collectContext(userId: string): Promise<EngineContext>

  /** Generate output via LLM */
  generateOutput(context: EngineContext): Promise<EngineOutput>

  /** Persist output to database */
  persistOutput(userId: string, output: EngineOutput): Promise<void>

  /** Build context pack for chat */
  buildChatContext(userId: string, opts?: { sessionId?: string; topic?: string }): Promise<Record<string, unknown>>
}
