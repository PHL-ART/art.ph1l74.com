'use client'

import type { Editor } from '@tiptap/react'
import { useState } from 'react'
import { newSpecialCard } from '@/entities/post/specialProject'
import { normalizePublicLink } from '@/shared/lib/publicLink'

interface Props {
  editor: Editor | null
  onInsertImage: () => void
  special?: boolean
}

const BTN = 'flex items-center justify-center w-8 h-8 text-sm'
const ACTIVE = { background: 'rgba(255,59,48,0.18)', color: '#ff3b30' }
const INACTIVE = { color: 'rgba(255,255,255,0.7)' }

export function EditorToolbar({ editor, onInsertImage, special = false }: Props) {
  const [linkOpen, setLinkOpen] = useState(false)
  const [link, setLink] = useState('')
  if (!editor) return null

  const actions = [
    {
      label: 'B',
      title: 'Bold',
      action: () => editor.chain().focus().toggleBold().run(),
      active: editor.isActive('bold'),
    },
    {
      label: 'I',
      title: 'Italic',
      action: () => editor.chain().focus().toggleItalic().run(),
      active: editor.isActive('italic'),
    },
    {
      label: 'H2',
      title: 'Heading 2',
      action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
      active: editor.isActive('heading', { level: 2 }),
    },
    {
      label: 'H3',
      title: 'Heading 3',
      action: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
      active: editor.isActive('heading', { level: 3 }),
    },
    {
      label: '❝',
      title: 'Blockquote',
      action: () => editor.chain().focus().toggleBlockquote().run(),
      active: editor.isActive('blockquote'),
    },
    {
      label: 'L',
      title: 'Lead paragraph',
      action: () => {
        const isLead = editor.isActive('paragraph', { 'data-is-lead': 'true' })
        editor
          .chain()
          .focus()
          .updateAttributes('paragraph', { 'data-is-lead': isLead ? null : 'true' })
          .run()
      },
      active: editor.isActive('paragraph', { 'data-is-lead': 'true' }),
    },
  ]
  if (special) actions.push(
    { label: 'U', title: 'Подчеркнуть', action: () => editor.chain().focus().toggleUnderline().run(), active: editor.isActive('underline') },
    { label: 'S', title: 'Зачеркнуть', action: () => editor.chain().focus().toggleStrike().run(), active: editor.isActive('strike') },
    { label: '↗', title: 'Ссылка', active: editor.isActive('link'), action: () => {
      setLink(editor.getAttributes('link').href ?? '')
      setLinkOpen(true)
      return true
    } },
  )

  return (
    <div
      className="flex items-center justify-center gap-1 flex-wrap"
      style={{
        padding: '8px 16px',
        borderBottom: '1px solid rgba(255,255,255,0.08)',
        background: '#0a0708',
        position: 'sticky',
        top: 0,
        zIndex: 10,
      }}
    >
      {actions.map(({ label, title, action, active }) => (
        <button
          key={title}
          title={title}
          onClick={action}
          className={`${BTN} font-nav font-bold text-[12px]`}
          style={active ? ACTIVE : INACTIVE}
        >
          {label}
        </button>
      ))}
      <div
        style={{
          width: 1,
          height: 20,
          background: 'rgba(255,255,255,0.12)',
          margin: '0 4px',
        }}
      />
      <button
        title="Вставить изображение"
        onClick={onInsertImage}
        className={BTN}
        style={INACTIVE}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <path d="M21 15l-5-5L5 21" />
        </svg>
      </button>
      {special && <div className="flex flex-wrap justify-center gap-1 border-l border-white/10 pl-1">
        {[
          { label: 'Текст', action: () => editor.chain().focus().insertContent({ type: 'paragraph' }).run() },
          { label: 'Список', action: () => {
            if (!editor.chain().focus().toggleBulletList().run()) {
              return editor.chain().focus().insertContent({
                type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph' }] }],
              }).run()
            }
            return true
          } },
          { label: 'Места', action: () => editor.chain().focus().insertContent({
            type: 'specialBlock', attrs: { block: { type: 'ranking', items: [{ title: '' }] } },
          }).run() },
          { label: 'Карточка', action: () => editor.chain().focus().insertContent({
            type: 'specialBlock', attrs: { block: { type: 'card', items: [newSpecialCard()] } },
          }).run() },
          { label: 'Ряд карточек', action: () => editor.chain().focus().insertContent({
            type: 'specialBlock', attrs: { block: { type: 'cards', items: [newSpecialCard()] } },
          }).run() },
        ].map(({ label, action }) => (
          <button type="button" key={label} onClick={action} className="min-h-8 px-2 font-nav text-[11px] font-bold text-white/70 hover:bg-white/10">
            {label}
          </button>
        ))}
      </div>}
      {special && linkOpen && <form className="flex basis-full flex-wrap justify-center gap-2" onSubmit={event => {
        event.preventDefault()
        const href = normalizePublicLink(link)
        if (link.trim() && !href) return
        if (!href) editor.chain().focus().extendMarkRange('link').unsetLink().run()
        else if (editor.state.selection.empty && !editor.isActive('link')) {
          editor.chain().focus().insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] }).run()
        } else editor.chain().focus().extendMarkRange('link').setLink({ href }).run()
        setLinkOpen(false)
      }}>
        <input aria-label="Адрес ссылки" autoFocus type="url" value={link} placeholder="https://…" onChange={event => setLink(event.target.value)}
          className="max-w-full border border-white/20 bg-transparent px-2 py-1 text-sm" />
        <button type="submit" className="px-2 text-xs">Применить</button>
        <button type="button" className="px-2 text-xs" onClick={() => setLinkOpen(false)}>Отмена</button>
      </form>}
    </div>
  )
}
