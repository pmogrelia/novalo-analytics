'use client'

import React, { Suspense } from "react"
import { useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { getSupabaseClient } from '@/lib/supabase/client'

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  // Check for error from auth callback
  const authError = searchParams.get('error')
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setIsLoading(true)

    if (!email) {
      setError('Enter your email')
      setIsLoading(false)
      return
    }
    if (!password) {
      setError('Enter your password')
      setIsLoading(false)
      return
    }

    try {
      const supabase = getSupabaseClient()
      
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (signInError) {
        if (signInError.message.includes('Invalid login credentials')) {
          setError('Invalid email or password')
        } else if (signInError.message.includes('Email not confirmed')) {
          setError('Email not confirmed. Go to Supabase dashboard > Authentication > Users, find your user and click "Confirm" to manually confirm for development.')
        } else {
          setError(signInError.message)
        }
        return
      }

      if (data.user) {
        router.push('/app/home')
        router.refresh()
      }
    } catch (err) {
      console.error('Login error:', err)
      setError('Something went wrong. Try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="w-full max-w-sm">
      <div className="mb-10">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          Welcome back
        </h1>
        <p className="text-muted-foreground mt-2">
          Sign in to continue
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {(error || authError) && (
          <Alert variant="destructive" className="border-destructive/50 bg-destructive/10">
            <AlertDescription className="text-destructive">
              {error || (authError === 'auth_callback_error' ? 'Authentication failed. Please try again.' : authError)}
            </AlertDescription>
          </Alert>
        )}
        
        <div className="space-y-2">
          <Label htmlFor="email" className="text-foreground font-medium">Email</Label>
          <Input
            id="email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-12 bg-card border-border rounded-xl px-4"
            disabled={isLoading}
            autoComplete="email"
          />
        </div>
        
        <div className="space-y-2">
          <Label htmlFor="password" className="text-foreground font-medium">Password</Label>
          <Input
            id="password"
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-12 bg-card border-border rounded-xl px-4"
            disabled={isLoading}
            autoComplete="current-password"
          />
        </div>

        <Button 
          type="submit" 
          className="w-full h-12 bg-foreground text-background hover:bg-foreground/90 font-medium rounded-xl"
          disabled={isLoading}
        >
          {isLoading ? (
            <span className="flex items-center gap-2">
              <Spinner className="h-4 w-4" />
              Signing in...
            </span>
          ) : (
            'Sign in'
          )}
        </Button>
      </form>

      <p className="text-center text-muted-foreground mt-8">
        {"Don't have an account? "}
        <Link href="/signup" className="text-foreground font-medium hover:underline">
          Create one
        </Link>
      </p>
    </div>
  )
}

export default function LoginPage() {
  return (
    <main className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="px-6 py-6">
        <Link href="/" className="text-lg font-semibold tracking-tight text-foreground">
          novalo
        </Link>
      </header>

      {/* Content */}
      <div className="flex-1 flex items-center justify-center px-6 pb-20">
        <Suspense fallback={<Spinner className="h-8 w-8" />}>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  )
}
