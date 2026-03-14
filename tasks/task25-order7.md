# Task 25: Cognitive Engine API Routes

**Order**: 7 (API Routes)  
**Parallel With**: task24-order7, task26-order7, task27-order7  
**Dependencies**: Order 6 complete (background jobs, DAL)  
**Estimated Complexity**: Medium

---

## Objective

Create API routes for the Cognitive Engine: session management, book upload, and response submission.

---

## Requirements

### Functional Requirements

1. Get today's session
2. Submit challenge responses
3. Upload new book
4. List books and manage status
5. Get model card library

### Non-Functional Requirements

1. All routes authenticated
2. Proper error handling
3. File upload for books (PDF/EPUB/TXT)

---

## Implementation Steps

### Step 1: Create Session Routes

Create `app/api/cognitive/session/route.ts`:

```typescript
// app/api/cognitive/session/route.ts
import { createClient } from '@/lib/supabase/server';
import { sessionsDAL } from '@/lib/dal/cognitive';
import { triggerResponseProcessing } from '@/lib/inngest/triggers';
import { NextResponse } from 'next/server';

// GET - Get today's session or specific session
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get('id');

  try {
    const session = sessionId
      ? await sessionsDAL.getById(user.id, sessionId)
      : await sessionsDAL.getToday(user.id);

    if (!session) {
      return NextResponse.json({ session: null, message: 'No session found' });
    }

    return NextResponse.json({ session });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to fetch session' }, { status: 500 });
  }
}

// POST - Submit responses for a session
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { sessionId, responses } = await request.json() as {
    sessionId: string;
    responses: Record<number, string>;
  };

  if (!sessionId || !responses) {
    return NextResponse.json({ error: 'Missing sessionId or responses' }, { status: 400 });
  }

  try {
    // Save responses
    const formattedResponses = Object.entries(responses).map(([idx, answer]) => ({
      questionIndex: parseInt(idx),
      answer,
      submittedAt: new Date().toISOString(),
    }));

    await sessionsDAL.saveResponses(user.id, sessionId, formattedResponses);

    // Trigger background processing for feedback
    await triggerResponseProcessing(user.id, sessionId, responses);

    return NextResponse.json({ 
      success: true, 
      message: 'Responses submitted. Generating feedback...' 
    });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to submit responses' }, { status: 500 });
  }
}
```

### Step 2: Create Session History Route

Create `app/api/cognitive/session/history/route.ts`:

```typescript
// app/api/cognitive/session/history/route.ts
import { createClient } from '@/lib/supabase/server';
import { sessionsDAL } from '@/lib/dal/cognitive';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const bookId = searchParams.get('bookId');
  const limit = parseInt(searchParams.get('limit') || '10');

  try {
    const sessions = bookId
      ? await sessionsDAL.getByBook(user.id, bookId)
      : await sessionsDAL.getRecent(user.id, limit);

    const stats = await sessionsDAL.getStats(user.id);

    return NextResponse.json({ sessions, stats });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to fetch history' }, { status: 500 });
  }
}
```

### Step 3: Install PDF Parser

```bash
npm install pdf-parse
npm install -D @types/pdf-parse
```

### Step 4: Create Book Upload Route

Create `app/api/cognitive/upload/route.ts`:

```typescript
// app/api/cognitive/upload/route.ts
import { createClient } from '@/lib/supabase/server';
import { booksDAL, countWords } from '@/lib/dal/cognitive';
import { NextResponse } from 'next/server';

// Max file size: 10MB
const MAX_FILE_SIZE = 10 * 1024 * 1024;

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const title = formData.get('title') as string;
    const author = formData.get('author') as string | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    if (!title) {
      return NextResponse.json({ error: 'Title required' }, { status: 400 });
    }

    // Check file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'File too large (max 10MB)' }, { status: 400 });
    }

    // Extract text content based on file type
    const content = await extractContent(file);

    if (!content || content.trim().length < 100) {
      return NextResponse.json({ error: 'Could not extract content from file or content too short' }, { status: 400 });
    }

    // Clean up the extracted text
    const cleanedContent = cleanText(content);
    const totalWords = countWords(cleanedContent);

    if (totalWords < 50) {
      return NextResponse.json({ error: 'Not enough text content extracted' }, { status: 400 });
    }

    // Create book
    const book = await booksDAL.create(user.id, {
      title,
      author: author || undefined,
      content: cleanedContent,
      totalWords,
    });

    return NextResponse.json({ 
      success: true, 
      book: {
        id: book.id,
        title: book.title,
        totalWords: book.totalWords,
      }
    });
  } catch (err) {
    console.error('Upload error:', err);
    return NextResponse.json({ error: 'Failed to upload book' }, { status: 500 });
  }
}

/**
 * Extract text content from uploaded file
 */
async function extractContent(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);
  const filename = file.name.toLowerCase();

  // Handle plain text files
  if (filename.endsWith('.txt')) {
    return buffer.toString('utf-8');
  }

  // Handle PDF files using pdf-parse
  if (filename.endsWith('.pdf')) {
    try {
      // pdf-parse is the recommended simple PDF parser
      // It extracts text content from PDF documents
      const pdfParse = (await import('pdf-parse')).default;
      
      const data = await pdfParse(buffer, {
        // Options to improve text extraction
        max: 0, // No page limit
      });
      
      // pdf-parse returns { text, numpages, info, metadata, version }
      console.log(`Parsed PDF: ${data.numpages} pages, ${data.text.length} chars`);
      
      return data.text;
    } catch (pdfError) {
      console.error('PDF parsing error:', pdfError);
      throw new Error('Failed to parse PDF file');
    }
  }

  // Handle markdown files
  if (filename.endsWith('.md')) {
    return buffer.toString('utf-8');
  }

  // Default: try to read as text
  return buffer.toString('utf-8');
}

/**
 * Clean extracted text for better processing
 */
function cleanText(text: string): string {
  return text
    // Normalize whitespace
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    // Remove excessive newlines
    .replace(/\n{3,}/g, '\n\n')
    // Remove excessive spaces
    .replace(/[ \t]{2,}/g, ' ')
    // Trim each line
    .split('\n')
    .map(line => line.trim())
    .join('\n')
    // Final trim
    .trim();
}
```

**Important Notes for PDF Parsing:**

1. `pdf-parse` is the spec-recommended library for PDF text extraction
2. It works server-side (Node.js) and handles most standard PDFs
3. Complex PDFs with images/scanned text may not extract well
4. For production, consider adding a file type validation check

**Supported File Types:**
- `.txt` - Plain text (UTF-8)
- `.pdf` - PDF documents (via pdf-parse)
- `.md` - Markdown files

### Step 4: Create Books Management Route

Create `app/api/cognitive/books/route.ts`:

```typescript
// app/api/cognitive/books/route.ts
import { createClient } from '@/lib/supabase/server';
import { booksDAL } from '@/lib/dal/cognitive';
import { NextResponse } from 'next/server';

// GET - List all books
export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const books = await booksDAL.getAll(user.id);
    const activeBook = await booksDAL.getActive(user.id);

    // Return books without full content
    const booksLight = books.map(b => ({
      id: b.id,
      title: b.title,
      author: b.author,
      totalWords: b.totalWords,
      currentPosition: b.currentPosition,
      status: b.status,
      progress: Math.round((b.currentPosition / b.totalWords) * 100),
      createdAt: b.createdAt,
    }));

    return NextResponse.json({ 
      books: booksLight, 
      activeBookId: activeBook?.id 
    });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to fetch books' }, { status: 500 });
  }
}

// PATCH - Update book (set active, update status)
export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { bookId, action, status } = await request.json() as {
    bookId: string;
    action?: 'setActive';
    status?: 'active' | 'paused' | 'completed';
  };

  try {
    if (action === 'setActive') {
      await booksDAL.setActive(user.id, bookId);
    } else if (status) {
      await booksDAL.update(user.id, bookId, { status });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to update book' }, { status: 500 });
  }
}

// DELETE - Delete a book
export async function DELETE(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const bookId = searchParams.get('id');

  if (!bookId) {
    return NextResponse.json({ error: 'Book ID required' }, { status: 400 });
  }

  try {
    await booksDAL.delete(user.id, bookId);
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to delete book' }, { status: 500 });
  }
}
```

### Step 5: Create Model Cards Route

Create `app/api/cognitive/library/route.ts`:

```typescript
// app/api/cognitive/library/route.ts
import { createClient } from '@/lib/supabase/server';
import { modelCardsDAL } from '@/lib/dal/cognitive';
import { NextResponse } from 'next/server';

// GET - Get model card library
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const bookId = searchParams.get('bookId');
  const search = searchParams.get('search');

  try {
    let cards;

    if (search) {
      cards = await modelCardsDAL.search(user.id, search);
    } else if (bookId) {
      cards = await modelCardsDAL.getByBook(user.id, bookId);
    } else {
      cards = await modelCardsDAL.getAll(user.id);
    }

    const stats = await modelCardsDAL.getStats(user.id);
    const dueForReview = await modelCardsDAL.getDueForReview(user.id, 7);

    return NextResponse.json({ 
      cards, 
      stats,
      dueForReviewCount: dueForReview.length,
    });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to fetch library' }, { status: 500 });
  }
}

// POST - Record review of a card
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { cardId } = await request.json();

  try {
    await modelCardsDAL.recordReview(user.id, cardId);
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to record review' }, { status: 500 });
  }
}
```

### Step 6: Install PDF Parser

```bash
npm install pdf-parse
npm install -D @types/pdf-parse
```

---

## Output Files

| File | Purpose |
|------|---------|
| `app/api/cognitive/session/route.ts` | Session CRUD |
| `app/api/cognitive/session/history/route.ts` | Session history |
| `app/api/cognitive/upload/route.ts` | Book upload |
| `app/api/cognitive/books/route.ts` | Books management |
| `app/api/cognitive/library/route.ts` | Model card library |

---

## Verification

```typescript
// Test session
const session = await fetch('/api/cognitive/session').then(r => r.json());
console.log('Today session:', session);

// Test books
const books = await fetch('/api/cognitive/books').then(r => r.json());
console.log('Books:', books);

// Test upload
const formData = new FormData();
formData.append('file', file);
formData.append('title', 'Test Book');
const uploaded = await fetch('/api/cognitive/upload', {
  method: 'POST',
  body: formData,
}).then(r => r.json());
```

---

## Acceptance Criteria

- [ ] Get today's session works
- [ ] Submit responses triggers processing
- [ ] Book upload extracts text
- [ ] List books returns progress
- [ ] Set active book works
- [ ] Delete book works
- [ ] Model card library searchable
- [ ] All routes authenticated
