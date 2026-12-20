'use client'

import type { Editor } from '@tiptap/react'
import { useState } from 'react'
import { ActionIcon, Button, Divider, Group } from '@mantine/core'
import { newSpecialCard } from '@/entities/post/specialProject'
import { normalizePublicLink } from '@/shared/lib/publicLink'
import { InsertPhotoMenu, type PhotoInsert } from './InsertPhotoMenu'
import { insertMediaBlocks } from '../lib/insertMediaBlocks'

interface Props {
  editor: Editor | null
  onInsertImage: (type: PhotoInsert) => void
  special?: boolean
}

export function EditorToolbar({ editor, onInsertImage, special = false }: Props) {
  const [linkOpen, setLinkOpen] = useState(false)
  const [link, setLink] = useState('')
  const [activeControl, setActiveControl] = useState(0)
  if (!editor) return null

  const actions = [
    {
      label: 'B',
      title: 'Полужирный',
      action: () => editor.chain().focus().toggleBold().run(),
      active: editor.isActive('bold'),
    },
    {
      label: 'I',
      title: 'Курсив',
      action: () => editor.chain().focus().toggleItalic().run(),
      active: editor.isActive('italic'),
    },
    {
      label: 'H2',
      title: 'Заголовок второго уровня',
      action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
      active: editor.isActive('heading', { level: 2 }),
    },
    {
      label: 'H3',
      title: 'Заголовок третьего уровня',
      action: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
      active: editor.isActive('heading', { level: 3 }),
    },
    {
      label: '❝',
      title: 'Цитата',
      action: () => editor.chain().focus().toggleBlockquote().run(),
      active: editor.isActive('blockquote'),
    },
    {
      label: 'L',
      title: 'Лид',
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
    <Group role="toolbar" aria-label="Инструменты редактора" gap={4} justify="center"
      className="sticky top-0 z-10 border-b border-white/10 bg-[#0a0708] px-4 py-2 lg:static"
      onKeyDown={event => {
        const controls = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[data-format-control]'))
        const current = controls.findIndex(control => control === event.target)
        if (current < 0) return
        const move = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: controls.length - 1 }
        if (!(event.key in move)) return
        event.preventDefault()
        controls[(move[event.key as keyof typeof move] + controls.length) % controls.length]?.focus()
      }}>
      {actions.map(({ label, title, action, active }, index) => (
        <ActionIcon
          key={title}
          title={title}
          aria-label={title}
          aria-pressed={active}
          data-format-control
          tabIndex={activeControl === index ? 0 : -1}
          onFocus={() => setActiveControl(index)}
          onMouseDown={event => event.preventDefault()}
          onClick={action}
          size={32}
          variant={active ? 'filled' : 'subtle'}
          color={active ? 'studio' : 'dark.2'}
          className="font-nav text-xs font-bold"
        >
          {label}
        </ActionIcon>
      ))}
      <Divider orientation="vertical" mx={4} />
      <InsertPhotoMenu onSelect={onInsertImage} />
      {!special && <Button type="button" variant="subtle" color="dark.2" size="compact-sm"
        onMouseDown={event => event.preventDefault()} onClick={() => insertMediaBlocks(editor, [
          { type: 'audioBlock', attrs: { block: { type: 'audio', key: '', title: '' } } },
        ])}>
        Аудио
      </Button>}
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
          <Button type="button" key={label} variant="subtle" color="dark.2" size="compact-sm"
            onMouseDown={event => event.preventDefault()} onClick={action}>
            {label}
          </Button>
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
    </Group>
  )
}
