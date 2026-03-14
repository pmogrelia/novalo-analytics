import Link from 'next/link'

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="max-w-3xl mx-auto px-6 h-16 flex items-center">
          <Link href="/" className="text-lg font-semibold tracking-tight text-foreground">
            novalo
          </Link>
        </div>
      </header>
      <div className="max-w-3xl mx-auto px-6 py-16">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground mb-8">Terms of Service</h1>
        <div className="prose prose-neutral dark:prose-invert max-w-none space-y-6 text-muted-foreground">
          <p>
            Last updated: February 2026
          </p>
          <h2 className="text-xl font-semibold text-foreground">Acceptance</h2>
          <p>
            By using Novalo, you agree to these terms. If you don&apos;t agree, please don&apos;t use the service.
          </p>
          <h2 className="text-xl font-semibold text-foreground">The Service</h2>
          <p>
            Novalo provides AI-powered personal agents for reading comprehension, investment tracking, 
            and fitness management. The service is provided &quot;as is&quot; and we make no guarantees about 
            availability or accuracy of AI-generated content.
          </p>
          <h2 className="text-xl font-semibold text-foreground">Your Responsibilities</h2>
          <ul className="list-disc pl-6 space-y-2">
            <li>Keep your account credentials secure</li>
            <li>Don&apos;t use the service for anything illegal</li>
            <li>Don&apos;t attempt to abuse or overload the system</li>
            <li>Investment insights are informational only, not financial advice</li>
            <li>Fitness suggestions are informational only, not medical advice</li>
          </ul>
          <h2 className="text-xl font-semibold text-foreground">Disclaimer</h2>
          <p>
            Novalo is not a financial advisor, medical professional, or certified instructor. 
            AI-generated content should be used as a supplementary tool, not a replacement for 
            professional advice.
          </p>
          <h2 className="text-xl font-semibold text-foreground">Contact</h2>
          <p>
            Questions about these terms? Email us at{' '}
            <a href="mailto:hello@novalo.app" className="text-foreground underline">hello@novalo.app</a>.
          </p>
        </div>
      </div>
    </main>
  )
}
