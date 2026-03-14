// Reading Data Access Layer
// CRUD operations for books and reading-related data

import { createClient } from '@/lib/supabase/server'
import type { Database } from '@/db/types'

type Book = Database['public']['Tables']['books']['Row']
type InsertBook = Database['public']['Tables']['books']['Insert']
type UpdateBook = Database['public']['Tables']['books']['Update']

// ============================================
// BOOKS CRUD
// ============================================

export async function getBooks(userId: string) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('books')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  
  if (error) throw error
  return data
}

export async function getBook(userId: string, bookId: string) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('books')
    .select('*')
    .eq('id', bookId)
    .eq('user_id', userId)
    .single()
  
  if (error) throw error
  return data
}

export async function getActiveBook(userId: string) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('books')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(1)
    .single()
  
  if (error && error.code !== 'PGRST116') throw error // PGRST116 = no rows
  return data
}

export async function createBook(userId: string, book: Omit<InsertBook, 'id' | 'user_id' | 'created_at'>) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('books')
    .insert({
      user_id: userId,
      title: book.title,
      author: book.author,
      content: book.content,
      total_words: book.total_words,
      current_position: book.current_position ?? 0,
      status: book.status ?? 'active',
    })
    .select()
    .single()
  
  if (error) throw error
  return data
}

export async function updateBook(userId: string, bookId: string, updates: UpdateBook) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('books')
    .update(updates)
    .eq('id', bookId)
    .eq('user_id', userId)
    .select()
    .single()
  
  if (error) throw error
  return data
}

export async function updateBookProgress(userId: string, bookId: string, currentPosition: number) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('books')
    .update({ current_position: currentPosition })
    .eq('id', bookId)
    .eq('user_id', userId)
    .select()
    .single()
  
  if (error) throw error
  return data
}

export async function deleteBook(userId: string, bookId: string) {
  const supabase = await createClient()
  
  const { error } = await supabase
    .from('books')
    .delete()
    .eq('id', bookId)
    .eq('user_id', userId)
  
  if (error) throw error
  return true
}

// ============================================
// LEARNING SESSIONS
// ============================================

type LearningSession = Database['public']['Tables']['learning_sessions']['Row']

export async function getTodaySession(userId: string) {
  const supabase = await createClient()
  const today = new Date().toISOString().split('T')[0]
  
  const { data, error } = await supabase
    .from('learning_sessions')
    .select('*')
    .eq('user_id', userId)
    .eq('session_date', today)
    .single()
  
  if (error && error.code !== 'PGRST116') throw error
  return data
}

export async function getRecentSessions(userId: string, limit = 10) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('learning_sessions')
    .select('*')
    .eq('user_id', userId)
    .order('session_date', { ascending: false })
    .limit(limit)
  
  if (error) throw error
  return data
}

// ============================================
// MODEL CARDS
// ============================================

export async function getModelCards(userId: string, bookId?: string) {
  const supabase = await createClient()
  
  let query = supabase
    .from('model_cards')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  
  if (bookId) {
    query = query.eq('book_id', bookId)
  }
  
  const { data, error } = await query
  
  if (error) throw error
  return data
}

// ============================================
// HELPER FUNCTIONS
// ============================================

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}

export function calculateProgress(currentPosition: number, totalWords: number): number {
  if (totalWords === 0) return 0
  return Math.min(Math.round((currentPosition / totalWords) * 100), 100)
}

// Format book for frontend consumption
export function formatBookForFrontend(book: Book) {
  return {
    id: book.id,
    user_id: book.user_id,
    title: book.title,
    author: book.author,
    source_type: 'text' as const, // Default, could be extended
    progress: calculateProgress(book.current_position, book.total_words),
    created_at: book.created_at,
    status: book.status,
  }
}
