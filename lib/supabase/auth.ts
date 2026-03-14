// Auth helper functions for Supabase
import { createClient } from './server'
import { redirect } from 'next/navigation'

/**
 * Get current user from session
 * Use in Server Components
 */
export async function getUser() {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  
  if (error || !user) {
    return null
  }
  
  return user
}

/**
 * Require authenticated user or redirect to login
 * Use in Server Components for protected pages
 */
export async function requireUser() {
  const user = await getUser()
  
  if (!user) {
    redirect('/login')
  }
  
  return user
}

/**
 * Get session (includes access token)
 * Use when you need the full session object
 */
export async function getSession() {
  const supabase = await createClient()
  const { data: { session }, error } = await supabase.auth.getSession()
  
  if (error || !session) {
    return null
  }
  
  return session
}

/**
 * Sign out user
 * Use in Server Actions
 */
export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
