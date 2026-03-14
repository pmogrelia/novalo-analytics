// ============================================
// Alpha Vantage Market Data Service
// Free tier: 25 requests/day
// ============================================

export interface Quote {
  symbol: string
  price: number
  change: number
  change_percent: number
  volume: number
  fetched_at: string
}

const BASE_URL = 'https://www.alphavantage.co/query'

function getApiKey(): string {
  const key = process.env.ALPHA_VANTAGE_API_KEY
  if (!key) {
    throw new Error('ALPHA_VANTAGE_API_KEY is not configured')
  }
  return key
}

/**
 * Fetch a single stock quote from Alpha Vantage.
 * Uses the GLOBAL_QUOTE endpoint.
 */
export async function fetchQuote(symbol: string): Promise<Quote> {
  const apiKey = getApiKey()
  const url = `${BASE_URL}?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(symbol)}&apikey=${apiKey}`

  const response = await fetch(url, { next: { revalidate: 0 } })

  if (!response.ok) {
    throw new Error(`Alpha Vantage request failed: ${response.status} ${response.statusText}`)
  }

  const data = await response.json()

  // Check for rate limit / error
  if (data['Note'] || data['Information']) {
    throw new Error(`Alpha Vantage rate limit or error: ${data['Note'] || data['Information']}`)
  }

  const quote = data['Global Quote']
  if (!quote || !quote['05. price']) {
    throw new Error(`No quote data returned for ${symbol}`)
  }

  return {
    symbol: quote['01. symbol'] || symbol,
    price: parseFloat(quote['05. price']),
    change: parseFloat(quote['09. change']),
    change_percent: parseFloat(quote['10. change percent']?.replace('%', '') || '0'),
    volume: parseInt(quote['06. volume'] || '0', 10),
    fetched_at: new Date().toISOString(),
  }
}

/**
 * Fetch quotes for multiple symbols.
 * Fetches sequentially to respect rate limits.
 * Skips failures gracefully (returns partial results).
 */
export async function fetchQuotes(symbols: string[]): Promise<Quote[]> {
  const results: Quote[] = []

  for (const symbol of symbols) {
    try {
      const quote = await fetchQuote(symbol)
      results.push(quote)
      // Small delay between requests to be kind to rate limits
      if (symbols.indexOf(symbol) < symbols.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 300))
      }
    } catch (error) {
      console.error(`Failed to fetch quote for ${symbol}:`, error)
      // Return a stale/zero quote so the rest of the pipeline continues
      results.push({
        symbol,
        price: 0,
        change: 0,
        change_percent: 0,
        volume: 0,
        fetched_at: new Date().toISOString(),
      })
    }
  }

  return results
}
