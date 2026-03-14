# Task 33: Cognitive Engine Pages

**Order**: 9 (Engine UI Pages)  
**Parallel With**: task32-order9, task34-order9, task35-order9  
**Dependencies**: Order 8 complete (UI foundation)  
**Estimated Complexity**: High

---

## Objective

Create the complete Cognitive Engine UI: main page with today's session, challenge session flow, book library, and book upload.

---

## Requirements

### Functional Requirements

1. Main page: session overview or no-session state
2. Challenge session: display challenges, submit answers, view feedback
3. Book library: list books, search, manage
4. Upload: file upload with progress
5. Chat integration for each context

### Non-Functional Requirements

1. Mobile-optimized session flow
2. Clear progress indicators
3. Smooth transitions

---

## Implementation

### Step 1: Create Mind Main Page

Create `app/(dashboard)/mind/page.tsx`:

```tsx
// app/(dashboard)/mind/page.tsx
import { createClient } from '@/lib/supabase/server';
import { sessionsDAL, booksDAL, modelCardsDAL } from '@/lib/dal/cognitive';
import { PageContainer, PageHeader, EmptyState, Section } from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Brain, BookOpen, Library, Plus, ArrowRight, CheckCircle, Clock } from 'lucide-react';
import Link from 'next/link';

export default async function MindPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const [session, activeBook, stats, cardStats] = await Promise.all([
    sessionsDAL.getToday(user.id),
    booksDAL.getActive(user.id),
    sessionsDAL.getStats(user.id, 30),
    modelCardsDAL.getStats(user.id),
  ]);

  return (
    <PageContainer>
      <PageHeader 
        title="Mind" 
        description="Daily cognitive training"
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/mind/library">
              <Library className="h-4 w-4 mr-2" />
              Library
            </Link>
          </Button>
        }
      />

      {/* Today's Session */}
      <Section title="Today's Challenge">
        {session ? (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">{session.conceptName}</CardTitle>
                {session.status === 'completed' ? (
                  <span className="flex items-center text-sm text-green-600">
                    <CheckCircle className="h-4 w-4 mr-1" />
                    Completed
                  </span>
                ) : (
                  <span className="flex items-center text-sm text-yellow-600">
                    <Clock className="h-4 w-4 mr-1" />
                    {session.status === 'pending' ? 'Ready' : 'In Progress'}
                  </span>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {session.status === 'completed' ? (
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground line-clamp-3">
                    {session.modelCard || 'Model card generated'}
                  </p>
                  <div className="flex gap-2">
                    <Button asChild variant="outline" className="flex-1">
                      <Link href={`/mind/session/${session.id}`}>
                        Review Session
                      </Link>
                    </Button>
                    <Button asChild className="flex-1">
                      <Link href={`/mind/chat?session=${session.id}`}>
                        Discuss
                      </Link>
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    3 challenges ready for you to complete
                  </p>
                  <Button asChild className="w-full">
                    <Link href={`/mind/session/${session.id}`}>
                      Start Challenge
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <EmptyState
            icon={Brain}
            title="No challenge today"
            description={
              activeBook 
                ? "Your daily challenge will be generated at 6 AM"
                : "Upload a book to start learning"
            }
            action={
              !activeBook 
                ? { label: 'Upload Book', onClick: () => {} }
                : undefined
            }
          />
        )}
      </Section>

      {/* Quick Stats */}
      <Section title="Progress">
        <div className="grid grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-6 text-center">
              <p className="text-2xl font-bold">{stats.streak}</p>
              <p className="text-sm text-muted-foreground">Day Streak</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <p className="text-2xl font-bold">{stats.completed}</p>
              <p className="text-sm text-muted-foreground">Sessions</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <p className="text-2xl font-bold">{cardStats.total}</p>
              <p className="text-sm text-muted-foreground">Model Cards</p>
            </CardContent>
          </Card>
        </div>
      </Section>

      {/* Active Book */}
      {activeBook && (
        <Section title="Currently Reading">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                <BookOpen className="h-10 w-10 text-muted-foreground" />
                <div className="flex-1">
                  <h3 className="font-semibold">{activeBook.title}</h3>
                  {activeBook.author && (
                    <p className="text-sm text-muted-foreground">{activeBook.author}</p>
                  )}
                  <div className="mt-2">
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-primary"
                        style={{ width: `${Math.round((activeBook.currentPosition / activeBook.totalWords) * 100)}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {Math.round((activeBook.currentPosition / activeBook.totalWords) * 100)}% complete
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </Section>
      )}
    </PageContainer>
  );
}
```

### Step 2: Create Challenge Session Page

Create `app/(dashboard)/mind/session/[id]/page.tsx`:

```tsx
// app/(dashboard)/mind/session/[id]/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { PageContainer, PageHeader, LoadingPage } from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { CheckCircle, Loader2 } from 'lucide-react';
import type { Challenge, LearningSession } from '@/db/types';

export default function SessionPage() {
  const { id } = useParams();
  const router = useRouter();
  const [session, setSession] = useState<LearningSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [responses, setResponses] = useState<Record<number, string>>({});

  useEffect(() => {
    fetch(`/api/cognitive/session?id=${id}`)
      .then(res => res.json())
      .then(data => {
        setSession(data.session);
        setLoading(false);
      });
  }, [id]);

  const handleSubmit = async () => {
    if (!session) return;
    setSubmitting(true);

    await fetch('/api/cognitive/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: session.id, responses }),
    });

    // Redirect to wait for processing
    router.push(`/mind/session/${id}/feedback`);
  };

  if (loading) return <LoadingPage message="Loading session..." />;
  if (!session) return <div>Session not found</div>;

  const challenges = session.challenges as Challenge[];
  const isCompleted = session.status === 'completed';

  return (
    <PageContainer maxWidth="md">
      <PageHeader 
        title={session.conceptName}
        description={isCompleted ? 'Session completed' : 'Answer the challenges below'}
        backHref="/mind"
      />

      {isCompleted ? (
        <div className="space-y-6">
          {/* Show feedback */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-600" />
                Model Card
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap">{session.modelCard}</p>
            </CardContent>
          </Card>

          {session.tomorrowDrill && (
            <Card>
              <CardHeader>
                <CardTitle>Tomorrow's Drill</CardTitle>
              </CardHeader>
              <CardContent>
                <p>{session.tomorrowDrill}</p>
              </CardContent>
            </Card>
          )}

          <Button asChild className="w-full">
            <a href={`/mind/chat?session=${session.id}`}>
              Discuss This Concept
            </a>
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          {challenges.map((challenge, index) => (
            <Card key={index}>
              <CardHeader>
                <CardTitle className="text-base">
                  {index + 1}. {
                    challenge.type === 'explain' ? 'Explain' :
                    challenge.type === 'apply' ? 'Apply' : 'Counter'
                  }
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm">{challenge.question}</p>
                <div className="space-y-2">
                  <Label htmlFor={`answer-${index}`}>Your Answer</Label>
                  <Textarea
                    id={`answer-${index}`}
                    placeholder="Type your answer..."
                    value={responses[index] || ''}
                    onChange={(e) => setResponses(prev => ({
                      ...prev,
                      [index]: e.target.value,
                    }))}
                    rows={4}
                  />
                </div>
              </CardContent>
            </Card>
          ))}

          <Button 
            onClick={handleSubmit} 
            disabled={submitting || Object.keys(responses).length < challenges.length}
            className="w-full"
          >
            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Submit Answers
          </Button>
        </div>
      )}
    </PageContainer>
  );
}
```

### Step 3: Create Library Page

Create `app/(dashboard)/mind/library/page.tsx`:

```tsx
// app/(dashboard)/mind/library/page.tsx
import { createClient } from '@/lib/supabase/server';
import { booksDAL, modelCardsDAL } from '@/lib/dal/cognitive';
import { PageContainer, PageHeader, EmptyState, Section } from '@/components/layout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BookOpen, Brain, Plus } from 'lucide-react';
import Link from 'next/link';

export default async function LibraryPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const [books, cards] = await Promise.all([
    booksDAL.getAll(user.id),
    modelCardsDAL.getAll(user.id),
  ]);

  return (
    <PageContainer>
      <PageHeader 
        title="Library" 
        description="Your books and mental models"
        backHref="/mind"
        actions={
          <Button asChild>
            <Link href="/mind/upload">
              <Plus className="h-4 w-4 mr-2" />
              Upload Book
            </Link>
          </Button>
        }
      />

      <Tabs defaultValue="books">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="books">Books ({books.length})</TabsTrigger>
          <TabsTrigger value="cards">Model Cards ({cards.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="books" className="space-y-4 mt-4">
          {books.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No books yet"
              description="Upload a book to start learning"
              action={{ label: 'Upload Book', onClick: () => {} }}
            />
          ) : (
            books.map(book => (
              <Card key={book.id}>
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold">{book.title}</h3>
                      {book.author && (
                        <p className="text-sm text-muted-foreground">{book.author}</p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">
                        {Math.round((book.currentPosition / book.totalWords) * 100)}% complete
                      </p>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded ${
                      book.status === 'active' ? 'bg-green-100 text-green-700' :
                      book.status === 'completed' ? 'bg-blue-100 text-blue-700' :
                      'bg-gray-100 text-gray-700'
                    }`}>
                      {book.status}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="cards" className="space-y-4 mt-4">
          {cards.length === 0 ? (
            <EmptyState
              icon={Brain}
              title="No model cards yet"
              description="Complete challenges to build your library"
            />
          ) : (
            cards.map(card => (
              <Card key={card.id}>
                <CardContent className="pt-6">
                  <h3 className="font-semibold mb-2">{card.conceptName}</h3>
                  <p className="text-sm text-muted-foreground line-clamp-3">
                    {card.modelCard}
                  </p>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
```

### Step 4: Create Upload Page

Create `app/(dashboard)/mind/upload/page.tsx`:

```tsx
// app/(dashboard)/mind/upload/page.tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageContainer, PageHeader } from '@/components/layout';
import { FormWrapper, FormField, FileUpload } from '@/components/forms';
import { Input } from '@/components/ui/input';

export default function UploadPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !title) return;

    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title);
    if (author) formData.append('author', author);

    const res = await fetch('/api/cognitive/upload', {
      method: 'POST',
      body: formData,
    });

    const data = await res.json();

    if (!res.ok) {
      setError(data.error || 'Upload failed');
      setLoading(false);
      return;
    }

    router.push('/mind/library');
  };

  return (
    <PageContainer maxWidth="md">
      <PageHeader 
        title="Upload Book" 
        description="Add a new book to your learning library"
        backHref="/mind/library"
      />

      <FormWrapper onSubmit={handleSubmit} isLoading={loading} submitLabel="Upload Book">
        <FormField label="Title" required error={error || undefined}>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Book title"
            required
          />
        </FormField>

        <FormField label="Author">
          <Input
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="Author name (optional)"
          />
        </FormField>

        <FileUpload
          label="Book File"
          accept=".txt,.pdf"
          value={file}
          onChange={setFile}
          maxSize={10}
        />
      </FormWrapper>
    </PageContainer>
  );
}
```

---

## Output Files

| File | Purpose |
|------|---------|
| `app/(dashboard)/mind/page.tsx` | Main mind page |
| `app/(dashboard)/mind/session/[id]/page.tsx` | Challenge session |
| `app/(dashboard)/mind/library/page.tsx` | Books & cards library |
| `app/(dashboard)/mind/upload/page.tsx` | Book upload |

---

## Acceptance Criteria

- [ ] Main page shows today's session
- [ ] Challenge session displays questions
- [ ] Can submit answers
- [ ] Completed sessions show feedback
- [ ] Library shows books and model cards
- [ ] Book upload works
- [ ] Navigation between pages smooth
