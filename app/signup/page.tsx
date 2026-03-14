'use client'

import React from "react"
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { getSupabaseClient } from '@/lib/supabase/client'

export default function SignupPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setIsLoading(true)

    if (!name.trim()) {
      setError('Enter your name')
      setIsLoading(false)
      return
    }
    if (!email) {
      setError('Enter your email')
      setIsLoading(false)
      return
    }
    if (!password) {
      setError('Create a password')
      setIsLoading(false)
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters')
      setIsLoading(false)
      return
    }

    try {
      const supabase = getSupabaseClient()
      
      // Simple email/password signup without magic link
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            name: name.trim(),
          },
        },
      })

      if (signUpError) {
        setError(signUpError.message)
        return
      }

      // If we got a session, user is auto-confirmed - redirect immediately
      if (data.session) {
        router.push('/app/home')
        router.refresh()
        return
      }

      // If we got a user but no session, email confirmation is required
      // In this case, we should still allow them to proceed for development
      if (data.user) {
        // For development: Try to sign in immediately (works if email confirm is disabled in Supabase)
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        })

        if (signInData?.session) {
          router.push('/app/home')
          router.refresh()
          return
        }

        // If sign in also fails, email confirmation is truly required
        if (signInError?.message.includes('Email not confirmed')) {
          setError('Please check your email to confirm your account, or disable email confirmation in Supabase dashboard for development.')
        } else {
          // Account created but needs confirmation
          setError('Account created! Please check your Supabase dashboard - you may need to disable "Confirm email" in Authentication settings for localhost development.')
        }
      }
    } catch (err) {
      console.error('Signup error:', err)
      setError('Something went wrong. Try again.')
    } finally {
      setIsLoading(false)
    }
  }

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
        <div className="w-full max-w-sm">
          <div className="mb-10">
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">
              Create your account
            </h1>
            <p className="text-muted-foreground mt-2">
              Start building your second brain
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <Alert variant="destructive" className="border-destructive/50 bg-destructive/10">
                <AlertDescription className="text-destructive">{error}</AlertDescription>
              </Alert>
            )}
            
            <div className="space-y-2">
              <Label htmlFor="name" className="text-foreground font-medium">Name</Label>
              <Input
                id="name"
                type="text"
                placeholder="What should we call you?"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-12 bg-card border-border rounded-xl px-4"
                disabled={isLoading}
                autoComplete="name"
              />
            </div>
            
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
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 bg-card border-border rounded-xl px-4"
                disabled={isLoading}
                autoComplete="new-password"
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
                  Creating account...
                </span>
              ) : (
                'Create account'
              )}
            </Button>
          </form>

          <p className="text-center text-muted-foreground mt-8">
            Already have an account?{' '}
            <Link href="/login" className="text-foreground font-medium hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </main>
  )
}
