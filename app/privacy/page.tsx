import Link from 'next/link'

export default function PrivacyPage() {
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
        <h1 className="text-3xl font-semibold tracking-tight text-foreground mb-8">Privacy Policy</h1>
        <div className="prose prose-neutral dark:prose-invert max-w-none space-y-6 text-muted-foreground">
          <p>
            Last updated: February 2026
          </p>
          <h2 className="text-xl font-semibold text-foreground">Your Data, Your Control</h2>
          <p>
            Novalo is built with privacy at its core. We collect only the data you explicitly provide 
            to power your personal AI agents. Your books, holdings, fitness logs, and conversations are 
            yours alone.
          </p>
          <h2 className="text-xl font-semibold text-foreground">What We Collect</h2>
          <ul className="list-disc pl-6 space-y-2">
            <li>Account information (email, name) for authentication</li>
            <li>Data you input into reading, investing, and fitness engines</li>
            <li>Conversation history with your AI agents</li>
          </ul>
          <h2 className="text-xl font-semibold text-foreground">What We Don&apos;t Do</h2>
          <ul className="list-disc pl-6 space-y-2">
            <li>We never sell your personal data</li>
            <li>We never use your data to train AI models</li>
            <li>We never share your data with third parties for advertising</li>
          </ul>
          <h2 className="text-xl font-semibold text-foreground">Data Deletion</h2>
          <p>
            You can delete your account and all associated data at any time from your profile settings. 
            Deletion is permanent and irreversible.
          </p>
          <h2 className="text-xl font-semibold text-foreground">Contact</h2>
          <p>
            Questions about privacy? Email us at{' '}
            <a href="mailto:hello@novalo.app" className="text-foreground underline">hello@novalo.app</a>.
          </p>
        </div>
      </div>
    </main>
  )
}
