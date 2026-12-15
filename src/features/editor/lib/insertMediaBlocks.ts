import type { Editor, JSONContent } from '@tiptap/core'
import { NodeSelection } from '@tiptap/pm/state'

export function insertMediaBlocks(editor: Editor, blocks: JSONContent[]) {
  const selection = editor.state.selection
  // ProseMirror may select a newly inserted atom while the trailing paragraph is appended.
  const position = selection instanceof NodeSelection ? selection.to : { from: selection.from, to: selection.to }
  if (!editor.chain().focus().insertContentAt(position, blocks).run()) return

  const current = editor.state.selection
  if (current instanceof NodeSelection && editor.state.doc.resolve(current.to).nodeAfter?.isTextblock) {
    editor.commands.setTextSelection(current.to + 1)
  }
}
