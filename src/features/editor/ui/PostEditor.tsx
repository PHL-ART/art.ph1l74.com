'use client'

import { useMediaBaseUrl } from '@/features/media/ui/MediaBaseProvider'
import { getMediaUrl } from '@/shared/lib/mediaUrl'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import { Paragraph } from '@tiptap/extension-paragraph'
import Placeholder from '@tiptap/extension-placeholder'
import { Extension } from '@tiptap/core'
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import {
  blocksToHtml,
  tiptapJsonToBlocks,
  type Block,
  type TiptapDoc,
} from '@/features/editor/lib/tiptapConverter'
import { registerMedia } from '@/features/media/actions/registerMedia'
import { isSafeImageUrl } from '@/features/editor/lib/validateImageUrl'
import { saveDraft } from '@/features/admin/actions/saveDraft'
import { publishPost } from '@/features/admin/actions/publishPost'
import { cancelScheduledPost, retryChannelDelivery } from '@/features/admin/actions/managePublicationSchedule'
import { updatePublished } from '@/features/admin/actions/updatePublished'
import { createCategory } from '@/features/admin/actions/createCategory'
import { createTag } from '@/features/admin/actions/createTag'
import type { ComboboxOption } from './ComboboxSelect'
import { AdminSidebar } from '@/features/admin/ui/AdminSidebar'
import { EditorToolbar } from './EditorToolbar'
import { slugify } from '../lib/slugify'
import { MetadataPanel } from './MetadataPanel'
import { ImagePickerModal } from './ImagePickerModal'
import type { PostSourceLink, SourcePlatform } from './SourceLinksEditor'
import type { EditorPublicationSchedule, EditorDelivery } from './PublicationScheduleControls'

interface PostData {
  id: string
  title: string
  slug: string
  body: { blocks: unknown[] }
  status: string
  isFeatured: boolean
  coverImageKey: string | null
  categories: { id: string; name: string }[]
  tags: { id: string; name: string }[]
  socialLinks: PostSourceLink[]
  scheduledAt: string | null
  publicationSchedule: EditorPublicationSchedule | null
  deliveries: EditorDelivery[]
}

interface Props {
  post: PostData
  allCategories: { id: string; name: string }[]
  allTags: { id: string; name: string }[]
  sourcePlatforms: SourcePlatform[]
}

const CustomParagraph = Paragraph.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      'data-is-lead': {
        default: null,
        parseHTML: (el: Element) => el.getAttribute('data-is-lead'),
        renderHTML: (attrs: Record<string, unknown>) =>
          attrs['data-is-lead'] ? { 'data-is-lead': attrs['data-is-lead'] } : {},
      },
    }
  },
})

const ImageWithKey = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      'data-key': { default: null },
    }
  },
})

// Highlights image nodes that fall within the current selection range.
// Also intercepts Shift+Arrow to move the selection head through block images one at a time.
const selectionPluginKey = new PluginKey('imageSelection')

const ImageSelectionExtension = Extension.create({
  name: 'imageSelection',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: selectionPluginKey,
        props: {
          decorations(state) {
            const { selection, doc } = state
            if (selection.empty) return DecorationSet.empty
            const decorations: Decoration[] = []
            doc.nodesBetween(selection.from, selection.to, (node, pos) => {
              if (node.type.name === 'image') {
                decorations.push(
                  Decoration.node(pos, pos + node.nodeSize, {
                    class: 'phl-image-in-selection',
                  })
                )
              }
            })
            return DecorationSet.create(doc, decorations)
          },
        },
      }),
    ]
  },

  addKeyboardShortcuts() {
    return {
      'Shift-ArrowUp': () => {
        const { state } = this.editor
        const { selection, doc } = state
        const { $head, anchor } = selection

        // Case 1: cursor at start of a block — check if node before that block is an image
        if ($head.depth > 0 && $head.parentOffset === 0) {
          const blockStart = $head.before($head.depth)
          if (blockStart > 0) {
            const nodeBeforeBlock = doc.resolve(blockStart).nodeBefore
            if (nodeBeforeBlock?.type.name === 'image') {
              const newSel = TextSelection.create(doc, anchor, blockStart - nodeBeforeBlock.nodeSize)
              this.editor.view.dispatch(state.tr.setSelection(newSel))
              return true
            }
          }
        }

        // Case 2: between blocks — check if the previous sibling is an image
        const nodeBefore = $head.nodeBefore
        if (nodeBefore?.type.name === 'image') {
          const newSel = TextSelection.create(doc, anchor, $head.pos - nodeBefore.nodeSize)
          this.editor.view.dispatch(state.tr.setSelection(newSel))
          return true
        }

        return false
      },

      'Shift-ArrowDown': () => {
        const { state } = this.editor
        const { selection, doc } = state
        const { $head, anchor } = selection

        // Case 1: cursor at end of a block — check if node after that block is an image
        if ($head.depth > 0 && $head.parentOffset === $head.parent.content.size) {
          const blockEnd = $head.after($head.depth)
          if (blockEnd < doc.content.size) {
            const nodeAfterBlock = doc.resolve(blockEnd).nodeAfter
            if (nodeAfterBlock?.type.name === 'image') {
              const newSel = TextSelection.create(doc, anchor, blockEnd + nodeAfterBlock.nodeSize)
              this.editor.view.dispatch(state.tr.setSelection(newSel))
              return true
            }
          }
        }

        // Case 2: between blocks — check if the next sibling is an image
        const nodeAfter = $head.nodeAfter
        if (nodeAfter?.type.name === 'image') {
          const newSel = TextSelection.create(doc, anchor, $head.pos + nodeAfter.nodeSize)
          this.editor.view.dispatch(state.tr.setSelection(newSel))
          return true
        }

        return false
      },

      // When the selection spans images, ProseMirror's default delete doesn't handle
      // atom nodes — intercept and delete the whole range explicitly.
      'Backspace': () => {
        const { state } = this.editor
        const { selection } = state
        if (selection.empty) return false
        let hasImage = false
        state.doc.nodesBetween(selection.from, selection.to, node => {
          if (node.type.name === 'image') hasImage = true
        })
        if (!hasImage) return false
        this.editor.view.dispatch(state.tr.delete(selection.from, selection.to))
        return true
      },

      'Delete': () => {
        const { state } = this.editor
        const { selection } = state
        if (selection.empty) return false
        let hasImage = false
        state.doc.nodesBetween(selection.from, selection.to, node => {
          if (node.type.name === 'image') hasImage = true
        })
        if (!hasImage) return false
        this.editor.view.dispatch(state.tr.delete(selection.from, selection.to))
        return true
      },
    }
  },
})

// When text containing an image URL is pasted, insert it as an image block
// and register it in the media library (best-effort, async).
const PasteImageUrlExtension = Extension.create({
  name: 'pasteImageUrl',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('pasteImageUrl'),
        props: {
          handlePaste(view, event) {
            const text = event.clipboardData?.getData('text/plain')?.trim() ?? ''
            if (!isSafeImageUrl(text)) return false

            const imageType = view.state.schema.nodes['image']
            if (!imageType) return false

            const node = imageType.create({ src: text, 'data-key': text })
            view.dispatch(view.state.tr.replaceSelectionWith(node))

            const filename = text.split('/').pop()?.split('?')[0] ?? 'image.jpg'
            registerMedia({ key: text, filename, size: 0, contentType: 'image/jpeg' }).catch(() => {})

            return true
          },
        },
      }),
    ]
  },
})

function localDateTime(iso: string) {
  const date = new Date(iso)
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

export function PostEditor({ post, allCategories: initCategories, allTags: initTags, sourcePlatforms }: Props) {
  const router = useRouter()
  const mediaBase = useMediaBaseUrl()
  const isPublished = post.status === 'PUBLISHED'

  const [title, setTitle] = useState(post.title)
  const [slug, setSlug] = useState(post.slug)
  const slugManuallyEdited = useRef(Boolean(post.title) && post.slug !== slugify(post.title))
  const [isFeatured, setIsFeatured] = useState(post.isFeatured)
  const [selectedCategoryIds, setSelectedCategoryIds] = useState(post.categories.map(c => c.id))
  const [selectedTagIds, setSelectedTagIds] = useState(post.tags.map(t => t.id))
  const [allCategories, setAllCategories] = useState<ComboboxOption[]>(initCategories)
  const [allTags, setAllTags] = useState<ComboboxOption[]>(initTags)
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved')
  const [publishError, setPublishError] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [channelOverrides, setChannelOverrides] = useState<Record<string, boolean>>({})
  const [providers, setProviders] = useState<{ id: string; name: string; slug: string }[]>([])
  const [dateOverride, setDateOverride] = useState<string | null>(null)
  const [timeZone, setTimeZone] = useState('')
  const [scheduleBusy, setScheduleBusy] = useState(false)
  const storedDate = timeZone && post.scheduledAt ? localDateTime(post.scheduledAt) : ''
  const scheduledAt = dateOverride ?? storedDate
  const channelMap = {
    ...Object.fromEntries((post.publicationSchedule?.channels ?? []).map(slug => [slug, true])),
    ...channelOverrides,
  }
  const channelOptions = providers.concat(
    (post.publicationSchedule?.channels ?? [])
      .filter(slug => !providers.some(provider => provider.slug === slug))
      .map(slug => ({ id: slug, slug, name: `${slug} · не настроена` })),
  )
  const hasPendingDelivery = post.deliveries.some(delivery => delivery.state === 'READY' || delivery.state === 'SENDING')

  useEffect(() => setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone || 'Локальное время'), [])
  useEffect(() => {
    const waitingForSchedule = post.status === 'SCHEDULED' && post.publicationSchedule?.state === 'PENDING'
    if (!waitingForSchedule && !hasPendingDelivery) return
    const timer = setInterval(() => {
      if (hasPendingDelivery || (post.scheduledAt && Date.parse(post.scheduledAt) <= Date.now())) router.refresh()
    }, 20_000)
    return () => clearInterval(timer)
  }, [router, post.status, post.publicationSchedule?.state, post.scheduledAt, hasPendingDelivery])

  useEffect(() => {
    fetch('/api/admin/services?type=CROSS_POSTING&configured=true')
      .then(r => r.json())
      .then((d: { services: { id: string; name: string; slug: string }[] }) => {
        const svcs = d.services ?? []
        setProviders(svcs)
      })
      .catch(console.error)
  }, [])

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ paragraph: false }),
      CustomParagraph,
      ImageWithKey,
      Placeholder.configure({ placeholder: 'Начните писать...' }),
      ImageSelectionExtension,
      PasteImageUrlExtension,
    ],
    content: blocksToHtml(post.body as { blocks: Block[] }, mediaBase),
    editorProps: {
      attributes: {
        style: 'outline: none; min-height: 400px;',
        class: 'phl-editor',
      },
    },
    onUpdate: () => {
      setSaveStatus('unsaved')
      scheduleAutoSave()
    },
  })

  const doSave = useCallback(async () => {
    if (!editor) return false
    setSaveStatus('saving')
    const body = tiptapJsonToBlocks(editor.getJSON() as unknown as TiptapDoc)

    let result: { success: boolean; error?: string }
    if (isPublished) {
      result = await updatePublished(post.id, {
        title, slug, body, isFeatured,
        categoryIds: selectedCategoryIds,
        tagIds: selectedTagIds,
      })
    } else {
      result = await saveDraft(post.id, {
        title, slug, body, isFeatured,
        categoryIds: selectedCategoryIds,
        tagIds: selectedTagIds,
      })
    }
    setSaveStatus(result.success ? 'saved' : 'unsaved')
    return result.success
  }, [editor, post.id, isPublished, title, slug, isFeatured, selectedCategoryIds, selectedTagIds])

  const doSaveRef = useRef(doSave)
  useEffect(() => { doSaveRef.current = doSave }, [doSave])

  function scheduleAutoSave() {
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => doSaveRef.current(), 30_000)
  }

  useEffect(() => () => { if (saveTimer.current) clearTimeout(saveTimer.current) }, [])

  async function handlePublish() {
    setPublishError(null)
    try {
      const date = scheduledAt ? new Date(scheduledAt) : null
      if (date && (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now() || localDateTime(date.toISOString()) !== scheduledAt)) {
        setPublishError('Укажи будущую дату и время публикации')
        return
      }
      if (saveTimer.current) clearTimeout(saveTimer.current)
      if (!await doSave()) {
        setPublishError('Не удалось сохранить материал. Проверь изменения перед публикацией.')
        return
      }
      const result = await publishPost(
        post.id,
        channelMap,
        date?.toISOString(),
      )
      if (!result.success) {
        setPublishError(result.error ?? 'Ошибка публикации')
      } else {
        setDateOverride(null)
        setChannelOverrides({})
        router.refresh()
      }
    } catch {
      setPublishError('Не удалось выполнить публикацию. Проверь состояние материала.')
    }
  }

  async function changeSchedule(action: (postId: string) => ReturnType<typeof cancelScheduledPost>) {
    setPublishError(null)
    setScheduleBusy(true)
    try {
      const result = await action(post.id)
      if (!result.success) {
        setPublishError(result.error ?? 'Не удалось изменить расписание')
        return
      }
      setDateOverride(null)
      setChannelOverrides({})
      router.refresh()
    } catch {
      setPublishError('Не удалось изменить расписание')
    } finally {
      setScheduleBusy(false)
    }
  }

  function handleChannelsChange(slugs: string[]) {
    setChannelOverrides(Object.fromEntries(channelOptions.map(option => [option.slug, slugs.includes(option.slug)])))
  }

  async function handleSave() {
    setPublishError(null)
    if (saveTimer.current) clearTimeout(saveTimer.current)
    try {
      if (!await doSave()) {
        setPublishError('Не удалось сохранить пост.')
      } else if (post.status === 'DRAFT') {
        router.replace('/admin/dashboard')
      }
    } catch {
      setSaveStatus('unsaved')
      setPublishError('Не удалось сохранить пост.')
    }
  }

  function handleTitleChange(value: string) {
    setTitle(value)
    if (!isPublished && !slugManuallyEdited.current) setSlug(slugify(value) || post.slug)
    setSaveStatus('unsaved')
    scheduleAutoSave()
  }

  function handleCategoryChange(ids: string[]) {
    setSelectedCategoryIds(ids)
    setSaveStatus('unsaved')
    scheduleAutoSave()
  }

  function handleTagChange(ids: string[]) {
    setSelectedTagIds(ids)
    setSaveStatus('unsaved')
    scheduleAutoSave()
  }

  async function handleCreateCategory(name: string): Promise<ComboboxOption> {
    const created = await createCategory(name)
    setAllCategories(prev => [...prev, created].sort((a, b) => a.name.localeCompare(b.name, 'ru')))
    return created
  }

  async function handleCreateTag(name: string): Promise<ComboboxOption> {
    const created = await createTag(name)
    setAllTags(prev => [...prev, created].sort((a, b) => a.name.localeCompare(b.name, 'ru')))
    return created
  }

  function handleInsertImages(items: { key: string; src: string }[]) {
    if (!editor) return
    editor.commands.focus()
    for (const { src, key } of items) {
      // Each image needs its own run() so the cursor advances after each insertion
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      editor.chain().setImage({ src, 'data-key': key } as any).run()
    }
  }


  function handleEditorDrop(e: React.DragEvent) {
    const key = e.dataTransfer.getData('application/x-media-key')
    if (!key || !editor) return
    e.preventDefault()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    editor.chain().focus().setImage({ src: getMediaUrl(key, mediaBase), 'data-key': key } as any).run()
  }

  return (
    <div className="flex min-h-screen lg:h-screen lg:overflow-hidden" style={{ background: '#0e0a0b', color: '#fff' }}>
      <AdminSidebar />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row">
        {/* Scrollable editor area */}
        <div
          className="flex min-w-0 flex-1 flex-col lg:overflow-auto"
          onDragOver={e => { if (e.dataTransfer.types.includes('application/x-media-key')) e.preventDefault() }}
          onDrop={handleEditorDrop}
        >
          <EditorToolbar editor={editor} onInsertImage={() => setPickerOpen(true)} />

          <div className="mx-auto w-full max-w-[800px] px-5 py-8 lg:px-12">
            <EditorContent editor={editor} />
          </div>
        </div>

        {/* Right sidebar */}
        <MetadataPanel
          onDeleted={() => router.replace('/admin/dashboard')}
          postId={post.id}
          sourcePlatforms={sourcePlatforms}
          socialLinks={post.socialLinks}
          status={post.status}
          title={title}
          slug={slug}
          isFeatured={isFeatured}
          selectedCategoryIds={selectedCategoryIds}
          selectedTagIds={selectedTagIds}
          allCategories={allCategories}
          allTags={allTags}
          saveStatus={saveStatus}
          publishError={publishError}
          scheduledAt={scheduledAt}
          onTitleChange={handleTitleChange}
          onSlugChange={value => { slugManuallyEdited.current = true; setSlug(value) }}
          onIsFeaturedChange={setIsFeatured}
          onCategoryChange={handleCategoryChange}
          onTagChange={handleTagChange}
          onCreateCategory={handleCreateCategory}
          onCreateTag={handleCreateTag}
          onSave={handleSave}
          onPublish={handlePublish}
          onScheduledAtChange={setDateOverride}
          timeZone={timeZone}
          storedDate={storedDate}
          publicationSchedule={post.publicationSchedule}
          deliveries={post.deliveries}
          onSourceLinkChange={() => router.refresh()}
          scheduleBusy={scheduleBusy}
          onCancelSchedule={() => changeSchedule(cancelScheduledPost)}
          onRetryDelivery={slug => changeSchedule(id => retryChannelDelivery(id, slug))}
          providers={channelOptions}
          hasConfiguredPlatforms={providers.length > 0}
          channelMap={channelMap}
          onChannelsChange={handleChannelsChange}
        />
      </div>

      <ImagePickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onInsert={handleInsertImages}
      />
    </div>
  )
}
