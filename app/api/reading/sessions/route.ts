import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const today = searchParams.get('today')
    const bookId = searchParams.get('book_id')

    let query = supabase
      .from('learning_sessions')
      .select('*')
      .eq('user_id', user.id)
      .order('session_date', { ascending: false })

    if (today === 'true') {
      const todayStr = new Date().toISOString().split('T')[0]
      query = query.eq('session_date', todayStr).limit(1)
    } else if (bookId) {
      query = query.eq('book_id', bookId).limit(30)
    } else {
      query = query.limit(30)
    }

    const { data, error } = await query
    if (error) throw error

    if (today === 'true') {
      return NextResponse.json(data?.[0] || null)
    }
    return NextResponse.json(data)
  } catch (error) {
    console.error('Sessions GET error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
