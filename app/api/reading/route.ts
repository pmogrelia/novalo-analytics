import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getBooks, createBook, countWords, formatBookForFrontend } from '@/lib/dal/reading'

// GET /api/reading - Get all books for current user
export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    
    const books = await getBooks(user.id)
    const formattedBooks = books.map(formatBookForFrontend)
    
    return NextResponse.json({ data: formattedBooks })
  } catch (error) {
    console.error('Error fetching books:', error)
    return NextResponse.json({ error: 'Failed to fetch books' }, { status: 500 })
  }
}

// POST /api/reading - Create a new book
export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    
    const body = await request.json()
    const { title, author, content } = body
    
    if (!title || !content) {
      return NextResponse.json({ error: 'Title and content are required' }, { status: 400 })
    }
    
    const totalWords = countWords(content)
    
    const book = await createBook(user.id, {
      title,
      author: author || null,
      content,
      total_words: totalWords,
      current_position: 0,
      status: 'active',
    })
    
    return NextResponse.json({ data: formatBookForFrontend(book) }, { status: 201 })
  } catch (error) {
    console.error('Error creating book:', error)
    return NextResponse.json({ error: 'Failed to create book' }, { status: 500 })
  }
}
