# Chat API Verification

## Method 1: Node script (recommended)

With dev server running (`npm run dev`):

```bash
TEST_EMAIL=your@email.com TEST_PASSWORD=yourpassword npm run verify-chat
```

Custom message and engine:

```bash
TEST_EMAIL=you@example.com TEST_PASSWORD=pass npm run verify-chat "Summarize my portfolio" investing
TEST_EMAIL=you@example.com TEST_PASSWORD=pass npm run verify-chat "What are the key concepts?" reading
```

Uses `.env.local` for `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` if not set in env.

## Method 2: curl with Bearer token

1. Get an access token:
   ```bash
   TEST_EMAIL=you@example.com TEST_PASSWORD=pass npm run verify-chat -- --token-only
   ```
2. Copy the printed token and use it in curl:
2. Or sign in and grab token from a one-liner:

```bash
# Get token (requires jq)
TOKEN=$(curl -s -X POST "https://YOUR_PROJECT.supabase.co/auth/v1/token?grant_type=password" \
  -H "apikey: YOUR_ANON_KEY" -H "Content-Type: application/json" \
  -d '{"email":"you@example.com","password":"pass"}' | jq -r '.access_token')

# Call chat API
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"messages":[{"role":"user","content":"Summarize my portfolio"}],"engine":"investing"}'
```

Response is a streaming data stream (Vercel AI format). For plain text, use the Node script instead.
