// Novalo Type Definitions - API Contracts & Interfaces

// ============================================
// USER & AUTH TYPES
// ============================================

export type AgentKey = 'reading' | 'investing' | 'fitness'

export interface User {
  id: string
  name: string
  email: string
  created_at: string
  agents_enabled: AgentKey[]
}

export interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
}

// ============================================
// CHAT TYPES (Universal Chat System)
// ============================================

export interface ChatMessage {
  id: string
  user_id: string
  agent_key: AgentKey
  role: 'user' | 'assistant'
  content: string
  created_at: string
}

export interface ChatRequest {
  agent: AgentKey
  message: string
  context_ids?: string[]
}

export interface ChatResponse {
  message_id: string
  streamed_tokens?: string[]
  final_text: string
}

// ============================================
// READING AGENT TYPES
// ============================================

export type ReadingSourceType = 'pdf' | 'epub' | 'url' | 'text'

export interface ReadingDoc {
  id: string
  user_id: string
  title: string
  author?: string
  source_type: ReadingSourceType
  storage_path?: string
  url?: string
  progress: number // 0-100
  created_at: string
  last_summary_at?: string
}

export interface ReadingDrop {
  id: string
  user_id: string
  doc_id: string
  doc_title: string
  summary: string
  prompts: string[]
  created_at: string
  is_read: boolean
}

export interface UploadReadingRequest {
  type: ReadingSourceType
  title: string
  author?: string
  file?: File
  url?: string
  text?: string
}

export interface UploadReadingResponse {
  doc_id: string
  status: 'processing' | 'completed' | 'failed'
  error?: string
}

// ============================================
// INVESTING AGENT TYPES
// ============================================

export type TimeRange = '1D' | '1W' | '1M' | '1Y' | 'ALL'

export interface PortfolioAsset {
  id: string
  symbol: string
  name: string
  shares: number
  avg_cost: number
  current_price: number
  value: number
  allocation: number // percentage
  change_percent: number
  color: string
}

export interface Portfolio {
  total_value: number
  total_change: number
  change_percent: number
  assets: PortfolioAsset[]
  history: PortfolioHistory[]
}

export interface PortfolioHistory {
  date: string
  value: number
}

export interface NewsItem {
  id: string
  title: string
  summary: string
  source: string
  url: string
  published_at: string
  sentiment?: 'positive' | 'negative' | 'neutral'
}

export interface Strategy {
  id: string
  title: string
  description: string
  type: 'buy' | 'sell' | 'hold' | 'rebalance'
  confidence: number
}

export interface InvestingInsight {
  id: string
  type: 'risk' | 'opportunity' | 'suggestion'
  title: string
  description: string
}

// ============================================
// FITNESS AGENT TYPES
// ============================================

export interface ExerciseSet {
  reps: number
  weight?: number
}

export interface Exercise {
  id: string
  name: string
  sets: ExerciseSet[]
  duration_min?: number
}

export interface Workout {
  id: string
  user_id: string
  date: string
  duration_min: number
  exercises: Exercise[]
  notes?: string
}

export interface NutritionLog {
  id: string
  user_id: string
  date: string
  calories: number
  protein: number
  carbs?: number
  fats?: number
}

export interface WeeklyStats {
  workouts_count: number
  total_hours: number
  avg_steps: number
  sleep_score: number
  calories_avg: number
  protein_avg: number
}

export interface FitnessGoal {
  id: string
  type: 'weight' | 'strength' | 'endurance' | 'habit'
  title: string
  target: number
  current: number
  unit: string
}

// ============================================
// HOME DASHBOARD TYPES
// ============================================

export interface Reminder {
  id: string
  title: string
  description?: string
  due_date?: string
  agent_key?: AgentKey
  is_completed: boolean
}

export interface AgentHighlight {
  agent_key: AgentKey
  title: string
  description: string
  action_label?: string
  action_url?: string
}

export interface DashboardData {
  user: User
  reminders: Reminder[]
  highlights: AgentHighlight[]
  reading_progress?: number
  portfolio_change?: number
  workout_streak?: number
}

// ============================================
// API RESPONSE TYPES
// ============================================

export interface ApiResponse<T> {
  data?: T
  error?: string
  status: 'success' | 'error'
}

export interface PaginatedResponse<T> {
  items: T[]
  next_cursor?: string
  has_more: boolean
}
