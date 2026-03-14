// ============================================
// Quote Cache Service
// On-demand refresh with 15-minute TTL.
// Uses quote_cache table in Supabase.
// ============================================

import { getSupabaseAdmin } from '@/lib/supabase/admin'
import { fetchQuotes, type Quote } from './alpha-vantage'

const CACHE_TTL_MS = 15 * 60 * 1000 // 15 minutes

export interface CachedQuotes {
  quotes: Quote[]
  cached_at: string
  is_fresh: boolean
}

/**
 * Get quotes for symbols, refreshing cache if stale (> 15 min).
 * Called when user opens investing tab.
 */
export async function getQuotes(
  symbols: string[],
  forceRefresh = false
): Promise<CachedQuotes> {
  if (symbols.length === 0) {
    return { quotes: [], cached_at: new Date().toISOString(), is_fresh: true }
  }

  const supabase = getSupabaseAdmin()

  // 1. Check cache
  const { data: cached, error } = await supabase
    .from('quote_cache')
    .select('*')
    .in('symbol', symbols)

  if (error) {
    console.error('Error reading quote cache:', error)
  }

  const now = Date.now()
  const cachedMap = new Map(
    (cached || []).map(q => [q.symbol, q])
  )

  // 2. Determine which symbols need refresh
  const staleSymbols: string[] = []
  const freshQuotes: Quote[] = []

  for (const symbol of symbols) {
    const cachedQuote = cachedMap.get(symbol)
    if (
      !forceRefresh &&
      cachedQuote &&
      now - new Date(cachedQuote.fetched_at).getTime() < CACHE_TTL_MS
    ) {
      // Cache is fresh
      freshQuotes.push({
        symbol: cachedQuote.symbol,
        price: Number(cachedQuote.price),
        change: Number(cachedQuote.change),
        change_percent: Number(cachedQuote.change_percent),
        volume: Number(cachedQuote.volume),
        fetched_at: cachedQuote.fetched_at,
      })
    } else {
      staleSymbols.push(symbol)
    }
  }

  // 3. Fetch stale symbols
  let newQuotes: Quote[] = []
  if (staleSymbols.length > 0) {
    try {
      newQuotes = await fetchQuotes(staleSymbols)

      // 4. Upsert into cache
      const upsertData = newQuotes
        .filter(q => q.price > 0) // Only cache valid quotes
        .map(q => ({
          symbol: q.symbol,
          price: q.price,
          change: q.change,
          change_percent: q.change_percent,
          volume: q.volume,
          fetched_at: q.fetched_at,
        }))

      if (upsertData.length > 0) {
        const { error: upsertError } = await supabase
          .from('quote_cache')
          .upsert(upsertData, { onConflict: 'symbol' })

        if (upsertError) {
          console.error('Error upserting quote cache:', upsertError)
        }
      }
    } catch (err) {
      console.error('Failed to fetch quotes from Alpha Vantage:', err)
      // Fall back to stale cache for these symbols
      for (const symbol of staleSymbols) {
        const stale = cachedMap.get(symbol)
        if (stale) {
          newQuotes.push({
            symbol: stale.symbol,
            price: Number(stale.price),
            change: Number(stale.change),
            change_percent: Number(stale.change_percent),
            volume: Number(stale.volume),
            fetched_at: stale.fetched_at,
          })
        }
      }
    }
  }

  const allQuotes = [...freshQuotes, ...newQuotes]

  // Determine oldest fetch time
  const oldestFetch = allQuotes.reduce(
    (oldest, q) => {
      const t = new Date(q.fetched_at).getTime()
      return t < oldest ? t : oldest
    },
    now
  )

  return {
    quotes: allQuotes,
    cached_at: new Date(oldestFetch).toISOString(),
    is_fresh: staleSymbols.length === 0,
  }
}

/**
 * Force refresh all quotes for given symbols.
 * Used by manual refresh button and daily briefing job.
 */
export async function refreshQuotes(symbols: string[]): Promise<CachedQuotes> {
  return getQuotes(symbols, true)
}

/**
 * Get all cached quotes (no refresh).
 * For reading cached data without API calls.
 */
export async function getCachedQuotesOnly(symbols: string[]): Promise<CachedQuotes> {
  if (symbols.length === 0) {
    return { quotes: [], cached_at: new Date().toISOString(), is_fresh: true }
  }

  const supabase = getSupabaseAdmin()
  const { data: cached, error } = await supabase
    .from('quote_cache')
    .select('*')
    .in('symbol', symbols)

  if (error) {
    console.error('Error reading quote cache:', error)
    return { quotes: [], cached_at: new Date().toISOString(), is_fresh: false }
  }

  const quotes: Quote[] = (cached || []).map(q => ({
    symbol: q.symbol,
    price: Number(q.price),
    change: Number(q.change),
    change_percent: Number(q.change_percent),
    volume: Number(q.volume),
    fetched_at: q.fetched_at,
  }))

  const oldestFetch = quotes.reduce(
    (oldest, q) => {
      const t = new Date(q.fetched_at).getTime()
      return t < oldest ? t : oldest
    },
    Date.now()
  )

  const isFresh = Date.now() - oldestFetch < CACHE_TTL_MS

  return {
    quotes,
    cached_at: new Date(oldestFetch).toISOString(),
    is_fresh: isFresh,
  }
}
