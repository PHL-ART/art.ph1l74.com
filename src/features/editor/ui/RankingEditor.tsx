import type { RankedItem } from '@/entities/post/specialProject'
import { SortableGrip, useSortableRows } from './SortableGrip'
import { specialAction, specialInput } from './specialControls'

export function RankingEditor({ items, onChange }: { items: RankedItem[]; onChange: (items: RankedItem[]) => void }) {
  const { list, dropIndex, grip } = useSortableRows<HTMLOListElement>((from, to) => {
    const reordered = [...items]
    const [item] = reordered.splice(from, 1)
    reordered.splice(to, 0, item)
    onChange(reordered)
  })

  return <div>
    <ol ref={list} className="!my-0 grid !list-none gap-1 !pl-0">
      {items.map((item, index) => (
        <li key={index} className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1 border ${dropIndex === index
          ? 'border-[var(--studio-action)]' : 'border-transparent'}`}>
          <SortableGrip label={`Переместить позицию ${index + 1}`} events={grip(index)} />
          <input aria-label={`Позиция ${index + 1}`} placeholder="Название" value={item.title}
            className={specialInput} onChange={event => onChange(items.map((entry, current) =>
              current === index ? { ...entry, title: event.target.value } : entry))} />
          <button type="button" className="grid min-h-9 w-9 place-items-center text-white/65 hover:text-white"
            aria-label={`Удалить позицию ${index + 1}`} onClick={() => onChange(items.filter((_, current) => current !== index))}>
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 3v6m4-6v6" />
            </svg>
          </button>
        </li>
      ))}
    </ol>
    <button type="button" className={`${specialAction} mt-2`} onClick={() => onChange([...items, { title: '' }])}>Добавить позицию</button>
  </div>
}
