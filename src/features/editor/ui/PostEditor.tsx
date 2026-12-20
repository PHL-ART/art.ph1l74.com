'use client'

import { ScrollArea } from '@mantine/core'

import { useMediaBaseUrl } from '@/features/media/ui/MediaBaseProvider'
import { getMediaUrl } from '@/shared/lib/mediaUrl'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useEditor, EditorContent, type Editor } from '@tiptap/react'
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
import { AudioBlockNode } from './AudioBlockNode'
import type { PhotoInsert } from './InsertPhotoMenu'
import { PhotoCollectionNode } from './PhotoCollectionNode'
import { LegacyPostBlockNode } from './LegacyPostBlockNode'
import { slugify } from '../lib/slugify'
import { insertMediaBlocks } from '../lib/insertMediaBlocks'
import { MetadataPanel } from './MetadataPanel'
import { ImagePickerModal } from './ImagePickerModal'
import type { PostSourceLink, SourcePlatform } from './SourceLinksEditor'
import type { EditorPublicationSchedule, EditorDelivery } from './PublicationScheduleControls'
import { type EditablePostBody, type SpecialChapter, type SpecialProject } from '@/entities/post/specialProject'
import { SpecialContentNode } from './SpecialContentNode'
import { SpecialProjectSidebar } from './SpecialProjectSidebar'
import { specialBlocksToHtml, tiptapToSpecialBlocks } from '../lib/specialConverter'
import { SpecialProjectView } from '@/entities/post/ui/SpecialProject'
import { ArticleView, type ArticleViewProps } from '@/entities/post/ui/ArticleView'
import { articleFont } from '@/shared/lib/articleFont'
import { PostPreviewDialog } from './PostPreviewDialog'

interface PostData {
  id: string
  title: string
  slug: string
  body: { blocks: unknown[] }
  specialProject?: SpecialProject | null
  status: string
  isFeatured: boolean
  coverImageKey: string | null
  categories: { id: string; name: string }[]
  tags: { id: string; name: string }[]
  socialLinks: (PostSourceLink & ArticleViewProps['socialLinks'][number])[]
  publishedAt: string | null
  scheduledAt: string | null
  publicationSchedule: EditorPublicationSchedule | null
  deliveries: EditorDelivery[]
}

interface Props {
  post: PostData
  allCategories: ArticleViewProps['categories']
  allTags: ArticleViewProps['tags']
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
      'data-caption': { default: null },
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
  const [allCategories, setAllCategories] = useState(initCategories)
  const [allTags, setAllTags] = useState(initTags)
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved')
  const [publishError, setPublishError] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerSingle, setPickerSingle] = useState(false)
  const [photoInsert, setPhotoInsert] = useState<PhotoInsert>('image')
  const imageReceiver = useRef<((key: string) => void) | null>(null)
  const [project, setProject] = useState(post.specialProject ?? null)
  const projectRef = useRef(project)
  const editorChapters = useRef(new WeakMap<Editor, string>())
  const [chapterId, setChapterId] = useState(project?.chapters[0]?.id ?? null)
  const [removedChapter, setRemovedChapter] = useState<{ chapter: SpecialChapter; index: number } | null>(null)
  const [coverImageKey, setCoverImageKey] = useState(post.coverImageKey)
  const [preview, setPreview] = useState<{ blocks: Block[] } | SpecialProject | null>(null)
  const chapter = project?.chapters.find(item => item.id === chapterId)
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
    fetch('/api/admin/services?configured=true')
      .then(r => r.json())
      .then((d: { services: { id: string; name: string; slug: string }[] }) => {
        const svcs = d.services ?? []
        setProviders(svcs)
      })
      .catch(console.error)
  }, [])

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const saveError = useRef<string | null>(null)
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve())
  const editRevision = useRef(0)

  function chooseSpecialImage(receive: (key: string) => void) {
    imageReceiver.current = receive
    setPhotoInsert('image')
    setPickerSingle(true)
    setPickerOpen(true)
  }

  function markUnsaved() {
    editRevision.current++
    setSaveStatus('unsaved')
    scheduleAutoSave()
  }

  function changeProject(change: (current: SpecialProject) => SpecialProject) {
    if (!projectRef.current) return
    const updated = change(projectRef.current)
    projectRef.current = updated
    setProject(updated)
    markUnsaved()
  }

  const captureProject = useCallback((source: Editor | null) => {
    const current = projectRef.current
    const owner = source && editorChapters.current.get(source)
    if (!current || !source || source.isDestroyed || !owner) return current
    const blocks = tiptapToSpecialBlocks(source.getJSON() as unknown as TiptapDoc)
    projectRef.current = {
      ...current,
      chapters: current.chapters.map(item => item.id === owner ? { ...item, blocks } : item),
    }
    return projectRef.current
  }, [])

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ paragraph: false }),
      CustomParagraph,
      ImageWithKey,
      PhotoCollectionNode,
      Placeholder.configure({ placeholder: 'Начните писать...' }),
      ImageSelectionExtension,
      ...(project ? [SpecialContentNode.configure({ chooseImage: chooseSpecialImage })] : [PasteImageUrlExtension, LegacyPostBlockNode, AudioBlockNode]),
    ],
    content: project
      ? specialBlocksToHtml(projectRef.current?.chapters.find(item => item.id === chapterId)?.blocks ?? [], mediaBase)
      : blocksToHtml(post.body as { blocks: Block[] }, mediaBase),
    editorProps: {
      transformPastedHTML(html) {
        if (!/data-legacy-post-block/i.test(html)) return html
        // Legacy embeds can contain trusted CMS HTML. Never import them through the clipboard.
        const doc = new DOMParser().parseFromString(html, 'text/html')
        doc.querySelectorAll('[data-legacy-post-block]').forEach(node => node.remove())
        return doc.body.innerHTML
      },
      attributes: {
        style: 'outline: none; min-height: 400px;',
        class: project ? 'phl-editor special-copy' : 'phl-editor',
      },
    },
    onBeforeCreate: ({ editor: currentEditor }) => {
      if (chapterId) editorChapters.current.set(currentEditor, chapterId)
    },
    onUpdate: ({ editor: currentEditor }) => {
      captureProject(currentEditor)
      markUnsaved()
    },
  }, [chapterId])

  function openPreview() {
    const currentProject = captureProject(editor)
    if (currentProject) setPreview(currentProject)
    else if (editor) setPreview(tiptapJsonToBlocks(editor.getJSON() as unknown as TiptapDoc))
  }

  const doSave = useCallback(async () => {
    if (!editor && !projectRef.current) return false
    setSaveStatus('saving')
    const revision = editRevision.current
    const body: EditablePostBody = captureProject(editor) ?? tiptapJsonToBlocks(editor!.getJSON() as unknown as TiptapDoc)
    const data = {
      title, slug, body, isFeatured,
      ...(projectRef.current && { coverImageKey }),
      categoryIds: selectedCategoryIds,
      tagIds: selectedTagIds,
    }
    const request = saveQueue.current.then(() =>
      isPublished ? updatePublished(post.id, data) : saveDraft(post.id, data))
    saveQueue.current = request.catch(() => {})
    const result = await request
    const currentRevision = revision === editRevision.current
    saveError.current = result.error ?? (currentRevision ? null : 'Появились новые правки. Сохрани материал ещё раз.')
    setSaveStatus(result.success && currentRevision ? 'saved' : 'unsaved')
    return result.success && currentRevision
  }, [captureProject, editor, post.id, isPublished, title, slug, isFeatured, coverImageKey, selectedCategoryIds, selectedTagIds])

  const doSaveRef = useRef(doSave)
  useEffect(() => { doSaveRef.current = doSave }, [doSave])

  function scheduleAutoSave() {
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      doSaveRef.current().catch(() => setSaveStatus('unsaved'))
    }, 30_000)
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
        setPublishError(saveError.current ?? 'Не удалось сохранить материал. Проверь изменения перед публикацией.')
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
        setPublishError(saveError.current ?? 'Не удалось сохранить пост.')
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
    markUnsaved()
  }

  function handleCategoryChange(ids: string[]) {
    setSelectedCategoryIds(ids)
    markUnsaved()
  }

  function handleTagChange(ids: string[]) {
    setSelectedTagIds(ids)
    markUnsaved()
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
    if (imageReceiver.current) {
      if (items[0]) imageReceiver.current(items[0].key)
      imageReceiver.current = null
      return
    }
    if (!editor || !items.length) return
    if (photoInsert !== 'image') {
      insertMediaBlocks(editor, [{
        type: 'photoCollection',
        attrs: { block: { type: 'photoCollection', layout: photoInsert, photos: items.map(({ key }) => ({ key })) } },
      }])
      return
    }
    insertMediaBlocks(editor, items.map(({ src, key }) => ({ type: 'image', attrs: { src, 'data-key': key } })))
  }


  function handleEditorDrop(e: React.DragEvent) {
    const key = e.dataTransfer.getData('application/x-media-key')
    if (!key || !editor) return
    e.preventDefault()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    editor.chain().focus().setImage({ src: getMediaUrl(key, mediaBase), 'data-key': key } as any).run()
  }

  function openEditorPicker(type: PhotoInsert) {
    imageReceiver.current = null
    setPhotoInsert(type)
    setPickerSingle(false)
    setPickerOpen(true)
  }

  function addChapter() {
    const next = { id: crypto.randomUUID(), title: 'Новая глава', blocks: [] }
    changeProject(current => ({ ...current, chapters: [...current.chapters, next] }))
    setChapterId(next.id)
  }

  function moveChapter(id: string, destination: number) {
    const current = projectRef.current?.chapters
    if (!current) return
    const index = current.findIndex(item => item.id === id)
    if (index < 0 || index === destination || destination < 0 || destination >= current.length) return
    const chapters = [...current]
    const [item] = chapters.splice(index, 1)
    chapters.splice(destination, 0, item)
    changeProject(previous => ({ ...previous, chapters }))
  }

  function deleteChapter(item: SpecialChapter) {
    const current = projectRef.current?.chapters ?? []
    const index = current.findIndex(entry => entry.id === item.id)
    if (index < 0) return
    const chapters = current.filter(entry => entry.id !== item.id)
    setRemovedChapter({ chapter: current[index], index })
    changeProject(previous => ({ ...previous, chapters }))
    setChapterId((chapters[index] ?? chapters.at(-1))?.id ?? null)
  }

  function undoChapterDeletion() {
    if (!removedChapter) return
    changeProject(previous => {
      const chapters = [...previous.chapters]
      chapters.splice(removedChapter.index, 0, removedChapter.chapter)
      return { ...previous, chapters }
    })
    setChapterId(removedChapter.chapter.id)
    setRemovedChapter(null)
  }

  return (
    <div className={`${articleFont.variable} flex min-h-screen lg:h-screen lg:overflow-hidden`} style={{ background: '#0e0a0b', color: '#fff' }}>
      <AdminSidebar />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row">
        {project && <SpecialProjectSidebar project={project} title={title} cover={coverImageKey} chapterId={chapterId}
          onTitle={handleTitleChange} onDetails={patch => changeProject(previous => ({ ...previous, ...patch }))}
          onChooseCover={() => chooseSpecialImage(key => { setCoverImageKey(key); markUnsaved() })}
          onRemoveCover={() => { setCoverImageKey(null); markUnsaved() }}
          onSelect={id => { captureProject(editor); setChapterId(id) }} onAdd={addChapter} onMove={moveChapter} onDelete={deleteChapter}
          onUndo={removedChapter ? undoChapterDeletion : null}
          onPreview={openPreview}
        />}
        <div
          className="flex min-h-0 min-w-0 flex-1 flex-col"
          onDragOver={e => { if (e.dataTransfer.types.includes('application/x-media-key')) e.preventDefault() }}
          onDrop={!project || chapter ? handleEditorDrop : undefined}
        >
          {(!project || chapter) && <EditorToolbar key={chapterId ?? 'article'} editor={editor} onInsertImage={openEditorPicker} special={Boolean(project)} />}

          <ScrollArea className="min-h-0 min-w-0 lg:flex-1" type="auto" offsetScrollbars="present" scrollbars="y">
            <div className="mx-auto w-full max-w-[800px] px-5 py-8 lg:px-12">
            {chapter && <input aria-label="Название главы" value={chapter.title}
              onChange={event => {
                const title = event.target.value
                changeProject(previous => ({ ...previous, chapters: previous.chapters.map(item => item.id === chapter.id ? { ...item, title } : item) }))
              }}
              className="mb-5 w-full border-b border-white/10 bg-transparent pb-2 font-display text-2xl font-bold" />}
            {project && !chapter ? <button type="button" onClick={addChapter} className="min-h-11 border border-white/15 px-4 text-sm">
              Добавить первую главу
            </button> : <EditorContent editor={editor} />}
            </div>
          </ScrollArea>
        </div>

        {/* Right sidebar */}
        <MetadataPanel
          hideTitle={Boolean(project)}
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
          onSlugChange={value => { slugManuallyEdited.current = true; setSlug(value); markUnsaved() }}
          onIsFeaturedChange={value => { setIsFeatured(value); markUnsaved() }}
          onCategoryChange={handleCategoryChange}
          onTagChange={handleTagChange}
          onCreateCategory={handleCreateCategory}
          onCreateTag={handleCreateTag}
          onSave={handleSave}
          onPreview={!project && editor ? openPreview : undefined}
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
          channelMap={channelMap}
          onChannelsChange={handleChannelsChange}
        />
      </div>

      <ImagePickerModal
        open={pickerOpen}
        onClose={() => { setPickerOpen(false); imageReceiver.current = null }}
        onInsert={handleInsertImages}
        single={pickerSingle}
        allowExternal={!project}
        libraryOnly={photoInsert !== 'image'}
      />
      {preview && <PostPreviewDialog onClose={() => setPreview(null)}>
        {'chapters' in preview ? (
          <SpecialProjectView title={title} project={preview} coverImageKey={coverImageKey} mediaBase={mediaBase} preview />
        ) : (
          <ArticleView title={title.trim() || 'Без названия'} blocks={preview.blocks}
            coverImageKey={coverImageKey} mediaBase={mediaBase} publishedAt={post.publishedAt}
            categories={allCategories.filter(category => selectedCategoryIds.includes(category.id))}
            tags={allTags.filter(tag => selectedTagIds.includes(tag.id))} socialLinks={post.socialLinks} preview />
        )}
      </PostPreviewDialog>}
    </div>
  )
}
