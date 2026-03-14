// Mock data for Novalo frontend development
// This simulates backend responses for UI development

import type {
  User,
  ReadingDoc,
  ReadingDrop,
  Portfolio,
  PortfolioAsset,
  NewsItem,
  Strategy,
  WeeklyStats,
  Workout,
  NutritionLog,
  Reminder,
  AgentHighlight,
} from './types'

// ============================================
// USER DATA
// ============================================

export const mockUser: User = {
  id: 'user_001',
  name: 'Prasham',
  email: 'prasham@example.com',
  created_at: '2026-01-15T00:00:00Z',
  agents_enabled: ['reading', 'investing', 'fitness'],
}

// ============================================
// READING DATA
// ============================================

export const mockReadingDocs: ReadingDoc[] = [
  {
    id: 'doc_001',
    user_id: 'user_001',
    title: 'Atomic Habits',
    author: 'James Clear',
    source_type: 'epub',
    progress: 68,
    created_at: '2026-01-10T00:00:00Z',
    last_summary_at: '2026-01-28T00:00:00Z',
  },
  {
    id: 'doc_002',
    user_id: 'user_001',
    title: 'Zero to One',
    author: 'Peter Thiel',
    source_type: 'pdf',
    progress: 34,
    created_at: '2026-01-18T00:00:00Z',
    last_summary_at: '2026-01-27T00:00:00Z',
  },
  {
    id: 'doc_003',
    user_id: 'user_001',
    title: 'The Pragmatic Programmer',
    author: 'David Thomas',
    source_type: 'pdf',
    progress: 12,
    created_at: '2026-01-25T00:00:00Z',
  },
  {
    id: 'doc_004',
    user_id: 'user_001',
    title: 'AI Research Paper: Transformers',
    source_type: 'url',
    url: 'https://arxiv.org/paper',
    progress: 100,
    created_at: '2026-01-20T00:00:00Z',
    last_summary_at: '2026-01-26T00:00:00Z',
  },
]

export const mockReadingDrops: ReadingDrop[] = [
  {
    id: 'drop_001',
    user_id: 'user_001',
    doc_id: 'doc_001',
    doc_title: 'Atomic Habits',
    summary: `Today's key insight from Atomic Habits:\n\n**The 1% Rule**: Small improvements compound over time. If you get 1% better each day, you'll be 37 times better by year's end.\n\n**Key Takeaway**: Focus on systems, not goals. Your habits are the compound interest of self-improvement.\n\n**Action Item**: Identify one small habit you can improve by 1% today.`,
    prompts: [
      'How can I apply the 1% rule to my coding practice?',
      'What systems should I build for consistent progress?',
      'How do I break bad habits using this framework?',
    ],
    created_at: '2026-01-29T08:00:00Z',
    is_read: false,
  },
  {
    id: 'drop_002',
    user_id: 'user_001',
    doc_id: 'doc_002',
    doc_title: 'Zero to One',
    summary: `From Zero to One:\n\n**Contrarian Thinking**: The best opportunities come from beliefs that are true but that most people disagree with.\n\n**Question to Ask**: "What important truth do very few people agree with you on?"`,
    prompts: [
      'What contrarian beliefs do I hold about technology?',
      'How can I identify zero-to-one opportunities in my field?',
    ],
    created_at: '2026-01-28T08:00:00Z',
    is_read: true,
  },
]

// ============================================
// INVESTING DATA
// ============================================

export const mockPortfolioAssets: PortfolioAsset[] = [
  {
    id: 'asset_001',
    symbol: 'AAPL',
    name: 'Apple Inc.',
    shares: 15,
    avg_cost: 175.50,
    current_price: 198.25,
    value: 2973.75,
    allocation: 35,
    change_percent: 2.4,
    color: '#6366F1',
  },
  {
    id: 'asset_002',
    symbol: 'GOOGL',
    name: 'Alphabet Inc.',
    shares: 8,
    avg_cost: 142.00,
    current_price: 156.80,
    value: 1254.40,
    allocation: 15,
    change_percent: -0.8,
    color: '#10B981',
  },
  {
    id: 'asset_003',
    symbol: 'MSFT',
    name: 'Microsoft Corp.',
    shares: 10,
    avg_cost: 380.00,
    current_price: 425.50,
    value: 4255.00,
    allocation: 50,
    change_percent: 1.2,
    color: '#F59E0B',
  },
]

export const mockPortfolio: Portfolio = {
  total_value: 8483.15,
  total_change: 156.32,
  change_percent: 1.88,
  assets: mockPortfolioAssets,
  history: [
    { date: '2026-01-23', value: 8100 },
    { date: '2026-01-24', value: 8200 },
    { date: '2026-01-25', value: 8150 },
    { date: '2026-01-26', value: 8300 },
    { date: '2026-01-27', value: 8350 },
    { date: '2026-01-28', value: 8400 },
    { date: '2026-01-29', value: 8483.15 },
  ],
}

export const mockNews: NewsItem[] = [
  {
    id: 'news_001',
    title: 'Apple Reports Record Q4 Earnings',
    summary: 'Apple exceeded analyst expectations with strong iPhone and Services revenue.',
    source: 'Bloomberg',
    url: '#',
    published_at: '2026-01-29T14:00:00Z',
    sentiment: 'positive',
  },
  {
    id: 'news_002',
    title: 'Fed Signals Potential Rate Cuts in Q2',
    summary: 'Federal Reserve hints at possible interest rate reductions amid cooling inflation.',
    source: 'Reuters',
    url: '#',
    published_at: '2026-01-29T10:00:00Z',
    sentiment: 'positive',
  },
  {
    id: 'news_003',
    title: 'Tech Sector Faces Regulatory Scrutiny',
    summary: 'New regulations may impact big tech companies operating in the EU market.',
    source: 'WSJ',
    url: '#',
    published_at: '2026-01-28T16:00:00Z',
    sentiment: 'negative',
  },
]

export const mockStrategies: Strategy[] = [
  {
    id: 'strat_001',
    title: 'Rebalance Tech Holdings',
    description: 'Your tech allocation is 85%. Consider diversifying into other sectors.',
    type: 'rebalance',
    confidence: 78,
  },
  {
    id: 'strat_002',
    title: 'Hold AAPL Position',
    description: 'Strong fundamentals and upcoming product cycle support current position.',
    type: 'hold',
    confidence: 85,
  },
]

// ============================================
// FITNESS DATA
// ============================================

export const mockWeeklyStats: WeeklyStats = {
  workouts_count: 4,
  total_hours: 5.5,
  avg_steps: 8234,
  sleep_score: 78,
  calories_avg: 2150,
  protein_avg: 145,
}

const mockSets = (count: number, reps: number, weight: number) =>
  Array.from({ length: count }, () => ({ reps, weight }))

export const mockWorkouts: Workout[] = [
  {
    id: 'workout_001',
    user_id: 'user_001',
    date: '2026-01-29',
    duration_min: 65,
    exercises: [
      { id: 'ex_001', name: 'Bench Press', sets: mockSets(4, 8, 185) },
      { id: 'ex_002', name: 'Incline Dumbbell Press', sets: mockSets(3, 10, 60) },
      { id: 'ex_003', name: 'Cable Flyes', sets: mockSets(3, 12, 30) },
      { id: 'ex_004', name: 'Tricep Pushdowns', sets: mockSets(3, 15, 50) },
    ],
    notes: 'Felt strong today. Increased bench by 5lbs.',
  },
  {
    id: 'workout_002',
    user_id: 'user_001',
    date: '2026-01-27',
    duration_min: 55,
    exercises: [
      { id: 'ex_005', name: 'Squats', sets: mockSets(4, 6, 225) },
      { id: 'ex_006', name: 'Romanian Deadlifts', sets: mockSets(3, 10, 135) },
      { id: 'ex_007', name: 'Leg Press', sets: mockSets(3, 12, 360) },
    ],
  },
]

export const mockNutritionLogs: NutritionLog[] = [
  {
    id: 'nutr_001',
    user_id: 'user_001',
    date: '2026-01-29',
    calories: 2200,
    protein: 155,
    carbs: 220,
    fats: 75,
  },
  {
    id: 'nutr_002',
    user_id: 'user_001',
    date: '2026-01-28',
    calories: 2100,
    protein: 140,
    carbs: 200,
    fats: 80,
  },
]

// ============================================
// HOME DASHBOARD DATA
// ============================================

export const mockReminders: Reminder[] = [
  {
    id: 'rem_001',
    title: 'Finish reading chapter 5',
    description: 'Atomic Habits - Identity-based habits',
    agent_key: 'reading',
    is_completed: false,
  },
  {
    id: 'rem_002',
    title: 'Review portfolio allocation',
    description: 'Weekly rebalancing check',
    agent_key: 'investing',
    is_completed: false,
  },
  {
    id: 'rem_003',
    title: 'Log today\'s workout',
    agent_key: 'fitness',
    is_completed: true,
  },
]

export const mockHighlights: AgentHighlight[] = [
  {
    agent_key: 'reading',
    title: 'New summary ready',
    description: 'Your daily reading drop from Atomic Habits is ready.',
    action_label: 'Read now',
    action_url: '/app/reading',
  },
  {
    agent_key: 'investing',
    title: 'Portfolio up 1.88%',
    description: 'AAPL driving gains with +2.4% today.',
    action_label: 'View details',
    action_url: '/app/investing',
  },
  {
    agent_key: 'fitness',
    title: '4-day streak',
    description: 'Keep it up! You\'re building momentum.',
    action_label: 'Log workout',
    action_url: '/app/fitness',
  },
]
