#!/usr/bin/env node
/**
 * Chat API verification script.
 * Signs in with Supabase, gets access token, then calls /api/chat.
 *
 * Usage:
 *   TEST_EMAIL=you@example.com TEST_PASSWORD=yourpass node scripts/verify-chat.mjs
 *   TEST_EMAIL=you@example.com TEST_PASSWORD=yourpass node scripts/verify-chat.mjs "Summarize my portfolio"
 *   TEST_EMAIL=you@example.com TEST_PASSWORD=yourpass node scripts/verify-chat.mjs "What are the key concepts?" investing
 *
 * Or with .env.local loaded:
 *   npx dotenv -e .env.local -- node scripts/verify-chat.mjs
 *
 * For curl-only (paste token from script output):
 *   curl -X POST http://localhost:3000/api/chat \
 *     -H "Content-Type: application/json" \
 *     -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
 *     -d '{"messages":[{"role":"user","content":"Summarize my portfolio"}],"engine":"investing"}'
 */

import { createClient } from '@supabase/supabase-js'
import { readFileSync, existsSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const rootDir = resolve(__dirname, '..')

// Load .env.local if present
function loadEnv() {
  const envPath = resolve(rootDir, '.env.local')
  if (existsSync(envPath)) {
    const content = readFileSync(envPath, 'utf-8')
    for (const line of content.split('\n')) {
      const m = line.match(/^([^#=]+)=(.*)$/)
      if (m) {
        const key = m[1].trim()
        const val = m[2].trim().replace(/^["']|["']$/g, '')
        if (!process.env[key]) process.env[key] = val
      }
    }
  }
}

loadEnv()

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const TEST_EMAIL = process.env.TEST_EMAIL
const TEST_PASSWORD = process.env.TEST_PASSWORD
const BASE_URL = process.env.BASE_URL || 'http://localhost:3000'

const message = process.argv[2] || 'Summarize my portfolio'
const engine = process.argv[3] || 'investing'

async function main() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local')
    process.exit(1)
  }

  if (!TEST_EMAIL || !TEST_PASSWORD) {
    console.error('Set TEST_EMAIL and TEST_PASSWORD (env or .env.local)')
    console.error('  TEST_EMAIL=you@example.com TEST_PASSWORD=pass node scripts/verify-chat.mjs')
    process.exit(1)
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  const { data, error } = await supabase.auth.signInWithPassword({ email: TEST_EMAIL, password: TEST_PASSWORD })

  if (error) {
    console.error('Sign-in failed:', error.message)
    process.exit(1)
  }

  const token = data.session?.access_token
  if (!token) {
    console.error('No access token in session')
    process.exit(1)
  }

  if (process.argv.includes('--token-only')) {
    console.log(token)
    process.exit(0)
  }

  console.error('Signed in. Calling chat API...\n')

  const res = await fetch(`${BASE_URL}/api/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      messages: [{ role: 'user', content: message }],
      engine,
    }),
  })

  if (!res.ok) {
    console.error(`API error ${res.status}: ${await res.text()}`)
    process.exit(1)
  }

  // Stream response (Vercel AI SDK UI message stream: SSE format)
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let full = ''
  let buffer = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    // SSE: events are "data: {...}\n\n" or "data: [DONE]\n\n"
    const parts = buffer.split(/\n\n+/)
    buffer = parts.pop() || ''
    for (const part of parts) {
      const m = part.match(/^data:\s*(.+)$/m)
      if (!m) continue
      const raw = m[1].trim()
      if (raw === '[DONE]') continue
      try {
        const obj = JSON.parse(raw)
        if (obj?.type === 'text-delta' && obj?.delta) full += obj.delta
        else if (obj?.type === 'reasoning-delta' && obj?.delta) full += obj.delta
      } catch (_) {}
    }
  }
  // Drain remaining buffer
  if (buffer) {
    const m = buffer.match(/^data:\s*(.+)$/m)
    if (m) {
      try {
        const obj = JSON.parse(m[1].trim())
        if (obj?.type === 'text-delta' && obj?.delta) full += obj.delta
        else if (obj?.type === 'reasoning-delta' && obj?.delta) full += obj.delta
      } catch (_) {}
    }
  }

  console.log(full || '(no text parsed from stream)')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
