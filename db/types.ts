// Novalo Database Types
// Generated from schema.sql + migration 002

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      users: {
        Row: {
          id: string
          email: string
          push_subscription: Json | null
          created_at: string
        }
        Insert: {
          id?: string
          email: string
          push_subscription?: Json | null
          created_at?: string
        }
        Update: {
          id?: string
          email?: string
          push_subscription?: Json | null
          created_at?: string
        }
        Relationships: []
      }
      books: {
        Row: {
          id: string
          user_id: string
          title: string
          author: string | null
          content: string
          total_words: number
          current_position: number
          pace_words_per_day: number
          status: 'active' | 'completed' | 'paused'
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          title: string
          author?: string | null
          content: string
          total_words: number
          current_position?: number
          pace_words_per_day?: number
          status?: 'active' | 'completed' | 'paused'
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          title?: string
          author?: string | null
          content?: string
          total_words?: number
          current_position?: number
          pace_words_per_day?: number
          status?: 'active' | 'completed' | 'paused'
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'books_user_id_fkey'
            columns: ['user_id']
            referencedRelation: 'users'
            referencedColumns: ['id']
          }
        ]
      }
      learning_sessions: {
        Row: {
          id: string
          user_id: string
          book_id: string
          session_date: string
          concept_name: string
          content_slice: string
          challenges: Json
          responses: Json | null
          feedback: Json | null
          model_card: string | null
          tomorrow_drill: string | null
          summary: string | null
          today_actions: Json | null
          status: 'pending' | 'in_progress' | 'completed'
          completed_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          book_id: string
          session_date: string
          concept_name: string
          content_slice: string
          challenges: Json
          responses?: Json | null
          feedback?: Json | null
          model_card?: string | null
          tomorrow_drill?: string | null
          summary?: string | null
          today_actions?: Json | null
          status?: 'pending' | 'in_progress' | 'completed'
          completed_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          book_id?: string
          session_date?: string
          concept_name?: string
          content_slice?: string
          challenges?: Json
          responses?: Json | null
          feedback?: Json | null
          model_card?: string | null
          tomorrow_drill?: string | null
          summary?: string | null
          today_actions?: Json | null
          status?: 'pending' | 'in_progress' | 'completed'
          completed_at?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'learning_sessions_user_id_fkey'
            columns: ['user_id']
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'learning_sessions_book_id_fkey'
            columns: ['book_id']
            referencedRelation: 'books'
            referencedColumns: ['id']
          }
        ]
      }
      model_cards: {
        Row: {
          id: string
          user_id: string
          session_id: string | null
          book_id: string | null
          concept_name: string
          model_card: string
          applications: Json | null
          failure_cases: Json | null
          last_reviewed: string | null
          review_count: number
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          session_id?: string | null
          book_id?: string | null
          concept_name: string
          model_card: string
          applications?: Json | null
          failure_cases?: Json | null
          last_reviewed?: string | null
          review_count?: number
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          session_id?: string | null
          book_id?: string | null
          concept_name?: string
          model_card?: string
          applications?: Json | null
          failure_cases?: Json | null
          last_reviewed?: string | null
          review_count?: number
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'model_cards_user_id_fkey'
            columns: ['user_id']
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'model_cards_session_id_fkey'
            columns: ['session_id']
            referencedRelation: 'learning_sessions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'model_cards_book_id_fkey'
            columns: ['book_id']
            referencedRelation: 'books'
            referencedColumns: ['id']
          }
        ]
      }
      holdings: {
        Row: {
          id: string
          user_id: string
          symbol: string
          shares: number
          cost_basis: number | null
          notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          symbol: string
          shares: number
          cost_basis?: number | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          symbol?: string
          shares?: number
          cost_basis?: number | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'holdings_user_id_fkey'
            columns: ['user_id']
            referencedRelation: 'users'
            referencedColumns: ['id']
          }
        ]
      }
      theses: {
        Row: {
          id: string
          user_id: string
          symbol: string
          thesis: string
          entry_reasons: Json | null
          risk_factors: Json | null
          exit_criteria: Json | null
          status: 'active' | 'closed' | 'watching'
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          symbol: string
          thesis: string
          entry_reasons?: Json | null
          risk_factors?: Json | null
          exit_criteria?: Json | null
          status?: 'active' | 'closed' | 'watching'
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          symbol?: string
          thesis?: string
          entry_reasons?: Json | null
          risk_factors?: Json | null
          exit_criteria?: Json | null
          status?: 'active' | 'closed' | 'watching'
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'theses_user_id_fkey'
            columns: ['user_id']
            referencedRelation: 'users'
            referencedColumns: ['id']
          }
        ]
      }
      investment_briefings: {
        Row: {
          id: string
          user_id: string
          briefing_date: string
          market_data: Json | null
          news_pack: Json | null
          analysis: string
          risk_flags: Json | null
          questions: Json | null
          summary: string | null
          today_actions: Json | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          briefing_date: string
          market_data?: Json | null
          news_pack?: Json | null
          analysis: string
          risk_flags?: Json | null
          questions?: Json | null
          summary?: string | null
          today_actions?: Json | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          briefing_date?: string
          market_data?: Json | null
          news_pack?: Json | null
          analysis?: string
          risk_flags?: Json | null
          questions?: Json | null
          summary?: string | null
          today_actions?: Json | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'investment_briefings_user_id_fkey'
            columns: ['user_id']
            referencedRelation: 'users'
            referencedColumns: ['id']
          }
        ]
      }
      fitness_goals: {
        Row: {
          id: string
          user_id: string
          category: 'weight' | 'strength' | 'cardio' | 'habit' | 'nutrition'
          metric: string
          target_value: number
          target_unit: string
          deadline: string | null
          status: 'active' | 'achieved' | 'abandoned'
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          category: 'weight' | 'strength' | 'cardio' | 'habit' | 'nutrition'
          metric: string
          target_value: number
          target_unit: string
          deadline?: string | null
          status?: 'active' | 'achieved' | 'abandoned'
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          category?: 'weight' | 'strength' | 'cardio' | 'habit' | 'nutrition'
          metric?: string
          target_value?: number
          target_unit?: string
          deadline?: string | null
          status?: 'active' | 'achieved' | 'abandoned'
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'fitness_goals_user_id_fkey'
            columns: ['user_id']
            referencedRelation: 'users'
            referencedColumns: ['id']
          }
        ]
      }
      fitness_logs: {
        Row: {
          id: string
          user_id: string
          log_date: string
          log_type: 'workout' | 'nutrition' | 'sleep' | 'weight' | 'steps'
          data: Json
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          log_date: string
          log_type: 'workout' | 'nutrition' | 'sleep' | 'weight' | 'steps'
          data: Json
          notes?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          log_date?: string
          log_type?: 'workout' | 'nutrition' | 'sleep' | 'weight' | 'steps'
          data?: Json
          notes?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'fitness_logs_user_id_fkey'
            columns: ['user_id']
            referencedRelation: 'users'
            referencedColumns: ['id']
          }
        ]
      }
      fitness_status: {
        Row: {
          id: string
          user_id: string
          status_date: string
          analysis: string
          on_track: Json | null
          adjustments: Json | null
          today_actions: Json | null
          flags: Json | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          status_date: string
          analysis: string
          on_track?: Json | null
          adjustments?: Json | null
          today_actions?: Json | null
          flags?: Json | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          status_date?: string
          analysis?: string
          on_track?: Json | null
          adjustments?: Json | null
          today_actions?: Json | null
          flags?: Json | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'fitness_status_user_id_fkey'
            columns: ['user_id']
            referencedRelation: 'users'
            referencedColumns: ['id']
          }
        ]
      }
      conversations: {
        Row: {
          id: string
          user_id: string
          engine: 'cognitive' | 'investment' | 'fitness'
          session_id: string | null
          topic: string | null
          messages: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          engine: 'cognitive' | 'investment' | 'fitness'
          session_id?: string | null
          topic?: string | null
          messages: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          engine?: 'cognitive' | 'investment' | 'fitness'
          session_id?: string | null
          topic?: string | null
          messages?: Json
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'conversations_user_id_fkey'
            columns: ['user_id']
            referencedRelation: 'users'
            referencedColumns: ['id']
          }
        ]
      }
      analytics_events: {
        Row: {
          id: number
          event_id: string
          occurred_at: string
          received_at: string
          session_id: string
          user_id: string | null
          app_surface: string
          event_type: string
          event_name: string | null
          page_url: string
          page_path: string
          referrer: string | null
          context: Json
          data: Json
          ip: string | null
          ua: string | null
        }
        Insert: {
          id?: number
          event_id?: string
          occurred_at: string
          received_at?: string
          session_id: string
          user_id?: string | null
          app_surface?: string
          event_type: string
          event_name?: string | null
          page_url: string
          page_path: string
          referrer?: string | null
          context?: Json
          data?: Json
          ip?: string | null
          ua?: string | null
        }
        Update: {
          id?: number
          event_id?: string
          occurred_at?: string
          received_at?: string
          session_id?: string
          user_id?: string | null
          app_surface?: string
          event_type?: string
          event_name?: string | null
          page_url?: string
          page_path?: string
          referrer?: string | null
          context?: Json
          data?: Json
          ip?: string | null
          ua?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'analytics_events_user_id_fkey'
            columns: ['user_id']
            referencedRelation: 'users'
            referencedColumns: ['id']
          }
        ]
      }
      analytics_sessions: {
        Row: {
          session_id: string
          first_seen_at: string
          last_seen_at: string
          entry_path: string
          exit_path: string
          total_events: number
          idle_ms: number
          context_summary: Json
        }
        Insert: {
          session_id: string
          first_seen_at: string
          last_seen_at: string
          entry_path: string
          exit_path: string
          total_events?: number
          idle_ms?: number
          context_summary?: Json
        }
        Update: {
          session_id?: string
          first_seen_at?: string
          last_seen_at?: string
          entry_path?: string
          exit_path?: string
          total_events?: number
          idle_ms?: number
          context_summary?: Json
        }
        Relationships: []
      }
      quote_cache: {
        Row: {
          symbol: string
          price: number
          change: number
          change_percent: number
          volume: number
          fetched_at: string
        }
        Insert: {
          symbol: string
          price: number
          change?: number
          change_percent?: number
          volume?: number
          fetched_at?: string
        }
        Update: {
          symbol?: string
          price?: number
          change?: number
          change_percent?: number
          volume?: number
          fetched_at?: string
        }
        Relationships: []
      }
    }
    Views: {}
    Functions: {}
    Enums: {
      book_status: 'active' | 'completed' | 'paused'
      session_status: 'pending' | 'in_progress' | 'completed'
      thesis_status: 'active' | 'closed' | 'watching'
      fitness_category: 'weight' | 'strength' | 'cardio' | 'habit' | 'nutrition'
      log_type: 'workout' | 'nutrition' | 'sleep' | 'weight' | 'steps'
      goal_status: 'active' | 'achieved' | 'abandoned'
      engine_type: 'cognitive' | 'investment' | 'fitness'
    }
    CompositeTypes: {}
  }
}

// Helper types for easier usage
export type Tables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row']
export type InsertTables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Insert']
export type UpdateTables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Update']

// Convenience type aliases
export type User = Tables<'users'>
export type Book = Tables<'books'>
export type LearningSession = Tables<'learning_sessions'>
export type ModelCard = Tables<'model_cards'>
export type Holding = Tables<'holdings'>
export type Thesis = Tables<'theses'>
export type InvestmentBriefing = Tables<'investment_briefings'>
export type FitnessGoal = Tables<'fitness_goals'>
export type FitnessLog = Tables<'fitness_logs'>
export type FitnessStatus = Tables<'fitness_status'>
export type Conversation = Tables<'conversations'>
export type AnalyticsEvent = Tables<'analytics_events'>
export type AnalyticsSession = Tables<'analytics_sessions'>
export type QuoteCache = Tables<'quote_cache'>

// Insert types
export type InsertBook = InsertTables<'books'>
export type InsertLearningSession = InsertTables<'learning_sessions'>
export type InsertModelCard = InsertTables<'model_cards'>
export type InsertHolding = InsertTables<'holdings'>
export type InsertThesis = InsertTables<'theses'>
export type InsertInvestmentBriefing = InsertTables<'investment_briefings'>
export type InsertFitnessGoal = InsertTables<'fitness_goals'>
export type InsertFitnessLog = InsertTables<'fitness_logs'>
export type InsertFitnessStatus = InsertTables<'fitness_status'>
export type InsertConversation = InsertTables<'conversations'>
export type InsertAnalyticsEvent = InsertTables<'analytics_events'>
export type InsertAnalyticsSession = InsertTables<'analytics_sessions'>
