// Investing Data Access Layer
// CRUD operations for holdings, theses

import { createClient } from '@/lib/supabase/server'
import type { Database } from '@/db/types'

type Holding = Database['public']['Tables']['holdings']['Row']
type InsertHolding = Database['public']['Tables']['holdings']['Insert']
type Thesis = Database['public']['Tables']['theses']['Row']
type InsertThesis = Database['public']['Tables']['theses']['Insert']

// ============================================
// HOLDINGS CRUD
// ============================================

export async function getHoldings(userId: string) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('holdings')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  
  if (error) throw error
  return data
}

export async function getHolding(userId: string, holdingId: string) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('holdings')
    .select('*')
    .eq('id', holdingId)
    .eq('user_id', userId)
    .single()
  
  if (error) throw error
  return data
}

export async function createHolding(userId: string, holding: Omit<InsertHolding, 'id' | 'user_id' | 'created_at' | 'updated_at'>) {
  const supabase = await createClient()
  
  // Check if holding for this symbol already exists
  const { data: existing } = await supabase
    .from('holdings')
    .select('id')
    .eq('user_id', userId)
    .eq('symbol', holding.symbol.toUpperCase())
    .single()
  
  if (existing) {
    // Update existing holding
    const { data, error } = await supabase
      .from('holdings')
      .update({
        shares: holding.shares,
        cost_basis: holding.cost_basis,
        notes: holding.notes,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existing.id)
      .select()
      .single()
    
    if (error) throw error
    return data
  }
  
  // Create new holding
  const { data, error } = await supabase
    .from('holdings')
    .insert({
      user_id: userId,
      symbol: holding.symbol.toUpperCase(),
      shares: holding.shares,
      cost_basis: holding.cost_basis,
      notes: holding.notes,
    })
    .select()
    .single()
  
  if (error) throw error
  return data
}

export async function updateHolding(userId: string, holdingId: string, updates: Partial<Holding>) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('holdings')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', holdingId)
    .eq('user_id', userId)
    .select()
    .single()
  
  if (error) throw error
  return data
}

export async function deleteHolding(userId: string, holdingId: string) {
  const supabase = await createClient()
  
  const { error } = await supabase
    .from('holdings')
    .delete()
    .eq('id', holdingId)
    .eq('user_id', userId)
  
  if (error) throw error
  return true
}

// ============================================
// THESES CRUD
// ============================================

export async function getTheses(userId: string, status?: 'active' | 'closed' | 'watching') {
  const supabase = await createClient()
  
  let query = supabase
    .from('theses')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  
  if (status) {
    query = query.eq('status', status)
  }
  
  const { data, error } = await query
  
  if (error) throw error
  return data
}

export async function createThesis(userId: string, thesis: Omit<InsertThesis, 'id' | 'user_id' | 'created_at' | 'updated_at'>) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('theses')
    .insert({
      user_id: userId,
      symbol: thesis.symbol.toUpperCase(),
      thesis: thesis.thesis,
      entry_reasons: thesis.entry_reasons,
      risk_factors: thesis.risk_factors,
      exit_criteria: thesis.exit_criteria,
      status: thesis.status ?? 'active',
    })
    .select()
    .single()
  
  if (error) throw error
  return data
}

export async function updateThesis(userId: string, thesisId: string, updates: Partial<Thesis>) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('theses')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', thesisId)
    .eq('user_id', userId)
    .select()
    .single()
  
  if (error) throw error
  return data
}

export async function deleteThesis(userId: string, thesisId: string) {
  const supabase = await createClient()
  
  const { error } = await supabase
    .from('theses')
    .delete()
    .eq('id', thesisId)
    .eq('user_id', userId)
  
  if (error) throw error
  return true
}

// ============================================
// PORTFOLIO CALCULATIONS
// ============================================

// Define color palette for assets
const ASSET_COLORS = [
  '#6366F1', // Indigo
  '#10B981', // Emerald
  '#F59E0B', // Amber
  '#EF4444', // Red
  '#8B5CF6', // Violet
  '#EC4899', // Pink
  '#06B6D4', // Cyan
  '#84CC16', // Lime
]

export async function getPortfolioSummary(userId: string) {
  const holdings = await getHoldings(userId)
  
  if (holdings.length === 0) {
    return {
      total_value: 0,
      total_change: 0,
      change_percent: 0,
      assets: [],
      history: [],
    }
  }
  
  // Calculate totals (using cost basis as placeholder for value since we don't have live prices)
  const totalCostBasis = holdings.reduce((sum, h) => {
    const basis = Number(h.cost_basis) || 0
    const shares = Number(h.shares) || 0
    return sum + (basis * shares)
  }, 0)
  
  // Format assets
  const assets = holdings.map((h, i) => {
    const costBasis = Number(h.cost_basis) || 0
    const shares = Number(h.shares) || 0
    const value = costBasis * shares
    
    return {
      id: h.id,
      symbol: h.symbol,
      name: h.symbol, // Would be fetched from market data API
      shares,
      avg_cost: costBasis,
      current_price: costBasis, // Placeholder - would be live price
      value,
      allocation: totalCostBasis > 0 ? Math.round((value / totalCostBasis) * 100) : 0,
      change_percent: 0, // Would be calculated from live price vs cost
      color: ASSET_COLORS[i % ASSET_COLORS.length],
    }
  })
  
  return {
    total_value: Math.round(totalCostBasis * 100) / 100,
    total_change: 0, // Would be calculated from live prices
    change_percent: 0,
    assets,
    history: [], // Would be fetched from historical data
  }
}

// ============================================
// FORMAT HELPERS
// ============================================

export function formatHoldingForFrontend(holding: Holding, colorIndex: number = 0) {
  const costBasis = Number(holding.cost_basis) || 0
  const shares = Number(holding.shares) || 0
  
  return {
    id: holding.id,
    symbol: holding.symbol,
    name: holding.symbol,
    shares,
    avg_cost: costBasis,
    current_price: costBasis, // Placeholder
    value: costBasis * shares,
    allocation: 0, // Calculated at portfolio level
    change_percent: 0,
    color: ASSET_COLORS[colorIndex % ASSET_COLORS.length],
  }
}
