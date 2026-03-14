import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center px-6 bg-background">
      <div className="text-center max-w-md">
        <h1 className="text-6xl font-semibold text-foreground mb-2">404</h1>
        <h2 className="text-xl font-medium text-foreground mb-2">Page not found</h2>
        <p className="text-muted-foreground mb-8">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <Link
          href="/app/home"
          className="inline-flex px-6 py-2.5 bg-foreground text-background rounded-full font-medium text-sm hover:bg-foreground/90 transition-colors"
        >
          Go home
        </Link>
      </div>
    </div>
  )
}
