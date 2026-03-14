import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getBook, updateBook, deleteBook, formatBookForFrontend } from '@/lib/dal/reading'

type RouteParams = { params: Promise<{ id: string }> }

// GET /api/reading/[id] - Get single book
export async function GET(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    
    const book = await getBook(user.id, id)
    
    if (!book) {
      return NextResponse.json({ error: 'Book not found' }, { status: 404 })
    }
    
    return NextResponse.json({ data: formatBookForFrontend(book) })
  } catch (error) {
    console.error('Error fetching book:', error)
    return NextResponse.json({ error: 'Failed to fetch book' }, { status: 500 })
  }
}

// PATCH /api/reading/[id] - Update book
export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    
    const body = await request.json()
    const { title, author, status, current_position } = body
    
    const updates: Record<string, unknown> = {}
    if (title !== undefined) updates.title = title
    if (author !== undefined) updates.author = author
    if (status !== undefined) updates.status = status
    if (current_position !== undefined) updates.current_position = current_position
    
    const book = await updateBook(user.id, id, updates)
    
    return NextResponse.json({ data: formatBookForFrontend(book) })
  } catch (error) {
    console.error('Error updating book:', error)
    return NextResponse.json({ error: 'Failed to update book' }, { status: 500 })
  }
}

// DELETE /api/reading/[id] - Delete book
export async function DELETE(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    
    await deleteBook(user.id, id)
    
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting book:', error)
    return NextResponse.json({ error: 'Failed to delete book' }, { status: 500 })
  }
}
