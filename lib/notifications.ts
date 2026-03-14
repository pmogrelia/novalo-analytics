// ============================================
// Push Notification Service
// Deterministic notifications + "missing inputs" logic.
// Uses web-push for sending.
// v1: Single subscription per user (stored in users.push_subscription)
// ============================================

import { getSupabaseAdmin } from '@/lib/supabase/admin'
import webpush from 'web-push'

interface PushSubscriptionData {
  endpoint: string
  keys: {
    p256dh: string
    auth: string
  }
}

/**
 * Send a push notification to a user.
 * Fails silently if user has no subscription or web-push is not configured.
 */
export async function sendNotification(
  userId: string,
  title: string,
  body: string,
  url?: string
): Promise<boolean> {
  try {
    const supabase = getSupabaseAdmin()

    // Get user's push subscription
    const { data: user } = await supabase
      .from('users')
      .select('push_subscription')
      .eq('id', userId)
      .single()

    if (!user?.push_subscription) {
      return false // No subscription, skip silently
    }

    const subscription = user.push_subscription as unknown as PushSubscriptionData

    // Check VAPID keys
    const vapidPublicKey = process.env.VAPID_PUBLIC_KEY
    const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY

    if (!vapidPublicKey || !vapidPrivateKey) {
      console.warn('VAPID keys not configured, skipping push notification')
      return false
    }

    webpush.setVapidDetails(
      `mailto:${process.env.VAPID_EMAIL || 'admin@novalo.app'}`,
      vapidPublicKey,
      vapidPrivateKey
    )

    const payload = JSON.stringify({
      title,
      body,
      url: url || '/app/home',
      timestamp: Date.now(),
    })

    await webpush.sendNotification(subscription as unknown as webpush.PushSubscription, payload)
    return true
  } catch (error) {
    console.error('Push notification failed:', error)

    // If subscription is invalid (410 Gone), remove it
    if (error && typeof error === 'object' && 'statusCode' in error && (error as { statusCode: number }).statusCode === 410) {
      const supabase = getSupabaseAdmin()
      await supabase
        .from('users')
        .update({ push_subscription: null })
        .eq('id', userId)
    }

    return false
  }
}

/**
 * Check what inputs are missing today for a user.
 * Used by the 8 PM "missing inputs" notification.
 */
export async function getMissingInputs(userId: string): Promise<string[]> {
  const supabase = getSupabaseAdmin()
  const today = new Date().toISOString().split('T')[0]

  const { data: todayLogs } = await supabase
    .from('fitness_logs')
    .select('log_type')
    .eq('user_id', userId)
    .eq('log_date', today)

  const loggedTypes = new Set((todayLogs || []).map(l => l.log_type))
  const missing: string[] = []

  if (!loggedTypes.has('workout')) missing.push('workout')
  if (!loggedTypes.has('nutrition')) missing.push('food')

  // Check reading session
  const { data: session } = await supabase
    .from('learning_sessions')
    .select('status')
    .eq('user_id', userId)
    .eq('session_date', today)
    .single()

  if (session && session.status === 'pending') {
    missing.push('reading challenge')
  }

  return missing
}
