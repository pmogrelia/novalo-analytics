import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { ArrowRight } from 'lucide-react'

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-background">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="text-lg font-semibold tracking-tight text-foreground">
            novalo
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/login" data-track="landing_sign_in_click" data-event-props='{"surface":"landing_header"}'>
              <Button variant="ghost" className="text-muted-foreground hover:text-foreground font-medium">
                Sign in
              </Button>
            </Link>
            <Link href="/signup" data-track="landing_get_started_click" data-event-props='{"surface":"landing_header"}'>
              <Button className="bg-foreground text-background hover:bg-foreground/90 font-medium rounded-full px-6">
                Get started
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="pt-32 pb-20 px-6">
        <div className="max-w-3xl mx-auto text-center">
          <h1 className="text-5xl md:text-6xl lg:text-7xl font-semibold tracking-tight text-foreground leading-[1.1] text-balance">
            Your second brain,
            <br />
            <span className="text-muted-foreground">actually intelligent.</span>
          </h1>
          <p className="mt-8 text-lg md:text-xl text-muted-foreground max-w-xl mx-auto leading-relaxed text-balance">
            Personal AI agents that work for you. From reading and investing to fitness and beyond.
          </p>
          <div className="mt-10 flex items-center justify-center gap-4">
            <Link href="/signup" data-track="landing_start_free_click" data-event-props='{"surface":"hero"}'>
              <Button size="lg" className="h-14 px-8 bg-foreground text-background hover:bg-foreground/90 font-medium rounded-full text-base">
                Start free
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
          <p className="mt-6 text-sm text-muted-foreground">
            No credit card required
          </p>
        </div>
      </section>

      {/* Agents Preview */}
      <section className="py-20 px-6 bg-secondary/50">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-foreground">
              Agents that grow with you.
            </h2>
            <p className="mt-4 text-muted-foreground text-lg max-w-lg mx-auto text-balance">
              Build your personal productivity system with specialized AI agents. Start with these, or add your own.
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-6">
            {/* Reading */}
            <div className="bg-card rounded-2xl p-8 border border-border hover:border-foreground/20 transition-colors">
              <div className="w-12 h-12 rounded-full bg-foreground flex items-center justify-center mb-6">
                <svg className="w-6 h-6 text-background" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-foreground mb-3">Reading</h3>
              <p className="text-muted-foreground leading-relaxed">
                Upload any book or article. Get daily summaries delivered to you. Ask questions, go deeper.
              </p>
            </div>

            {/* Investing */}
            <div className="bg-card rounded-2xl p-8 border border-border hover:border-foreground/20 transition-colors">
              <div className="w-12 h-12 rounded-full bg-foreground flex items-center justify-center mb-6">
                <svg className="w-6 h-6 text-background" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-foreground mb-3">Investing</h3>
              <p className="text-muted-foreground leading-relaxed">
                Track your portfolio in one place. Get AI-powered insights and strategies tailored to your holdings.
              </p>
            </div>

            {/* Fitness */}
            <div className="bg-card rounded-2xl p-8 border border-border hover:border-foreground/20 transition-colors">
              <div className="w-12 h-12 rounded-full bg-foreground flex items-center justify-center mb-6">
                <svg className="w-6 h-6 text-background" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-foreground mb-3">Fitness</h3>
              <p className="text-muted-foreground leading-relaxed">
                Log workouts and nutrition in seconds. Build streaks. Get personalized guidance that adapts to you.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Value Props */}
      <section className="py-20 px-6">
        <div className="max-w-3xl mx-auto">
          <div className="space-y-16">
            <div className="flex items-start gap-6">
              <div className="w-10 h-10 rounded-full bg-[#FF6B6B] flex items-center justify-center shrink-0">
                <span className="text-white font-semibold">1</span>
              </div>
              <div>
                <h3 className="text-xl font-semibold text-foreground mb-2">Built for builders</h3>
                <p className="text-muted-foreground leading-relaxed">
                  Designed for ambitious students, founders, and professionals who want to compound their growth across multiple dimensions.
                </p>
              </div>
            </div>
            
            <div className="flex items-start gap-6">
              <div className="w-10 h-10 rounded-full bg-[#FF6B6B] flex items-center justify-center shrink-0">
                <span className="text-white font-semibold">2</span>
              </div>
              <div>
                <h3 className="text-xl font-semibold text-foreground mb-2">Privacy by design</h3>
                <p className="text-muted-foreground leading-relaxed">
                  Your data stays yours. We never train on your personal information. Delete anything, anytime.
                </p>
              </div>
            </div>
            
            <div className="flex items-start gap-6">
              <div className="w-10 h-10 rounded-full bg-[#FF6B6B] flex items-center justify-center shrink-0">
                <span className="text-white font-semibold">3</span>
              </div>
              <div>
                <h3 className="text-xl font-semibold text-foreground mb-2">One unified chat</h3>
                <p className="text-muted-foreground leading-relaxed">
                  Talk to all your agents through a single conversational interface. Context-aware, always helpful.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-6 bg-foreground">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-background">
            Ready to level up?
          </h2>
          <p className="mt-4 text-background/70 text-lg">
            Join thousands of people using Novalo to build better habits.
          </p>
          <Link href="/signup" data-track="landing_get_started_click" data-event-props='{"surface":"footer_cta"}'>
            <Button size="lg" className="mt-8 h-14 px-8 bg-background text-foreground hover:bg-background/90 font-medium rounded-full text-base">
              Get started free
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-6 border-t border-border">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">
            &copy; 2026 Novalo
          </p>
          <div className="flex items-center gap-6">
            <Link href="/privacy" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Privacy
            </Link>
            <Link href="/terms" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Terms
            </Link>
            <a href="mailto:hello@novalo.app" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Contact
            </a>
          </div>
        </div>
      </footer>
    </main>
  )
}
