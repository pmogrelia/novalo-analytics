/**
 * Extract text content from a UIMessage's parts array.
 * In Vercel AI SDK v5, messages use `parts` instead of `content`.
 */
export function getMessageText(msg: { parts?: Array<{ type: string; text?: string }> }): string {
  if (!msg.parts) return ''
  return msg.parts
    .filter((p): p is { type: 'text'; text: string } => p.type === 'text' && typeof p.text === 'string')
    .map(p => p.text)
    .join('')
}
