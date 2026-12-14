import DOMPurify from 'isomorphic-dompurify'

interface TextBlockProps {
  html: string
  isLead?: boolean
}

export function TextBlock({ html, isLead }: TextBlockProps) {
  const clean = DOMPurify.sanitize(html, { ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'u', 's', 'code', 'pre', 'blockquote', 'a', 'br', 'p', 'span', 'ul', 'ol', 'li'], ALLOWED_ATTR: ['href', 'target', 'rel', 'start'] })
  return (
    <div
      className={isLead ? 'article-copy font-display' : 'article-copy'}
      style={isLead ? { fontSize: 'clamp(1.375rem, 2vw, 1.625rem)', fontWeight: 700, lineHeight: 1.4 } : undefined}
      dangerouslySetInnerHTML={{ __html: clean }}
    />
  )
}
