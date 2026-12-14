'use client'

import { specialImageRatios, type SpecialCard, type SpecialImageRatio } from '@/entities/post/specialProject'
import { SpecialCardFrame } from '@/entities/post/ui/SpecialProject/SpecialCardFrame'
import { useMediaBaseUrl } from '@/features/media/ui/MediaBaseProvider'
import { getMediaUrl } from '@/shared/lib/mediaUrl'
import { normalizePublicLink } from '@/shared/lib/publicLink'
import { specialAction } from './specialControls'
import { CardTaglineEditor } from './CardTaglineEditor'
import styles from './specialCardEditor.module.css'

export function SpecialCardEditor({ item, onChange, onChooseImage, onRemove, compact }: {
  item: SpecialCard
  onChange: (item: SpecialCard) => void
  onChooseImage: () => void
  onRemove?: () => void
  compact?: boolean
}) {
  const mediaBase = useMediaBaseUrl()
  const src = normalizePublicLink(getMediaUrl(item.imageKey, mediaBase))
  const change = (patch: Partial<SpecialCard>) => onChange({ ...item, ...patch })
  const changeLink = (index: number, patch: Partial<SpecialCard['links'][number]>) =>
    change({ links: item.links.map((link, current) => current === index ? { ...link, ...patch } : link) })

  return <div className={styles.editor}>
    <SpecialCardFrame compact={compact} imageRatio={item.imageRatio}
      media={<button type="button" className={styles.mediaButton} onClick={onChooseImage}
        aria-label={src ? 'Заменить изображение' : 'Выбрать изображение'}>
        {src
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={src} alt="" draggable={false} />
          : <span>Выбрать изображение</span>}
      </button>}
      mediaControls={<div className={styles.mediaControls}>
        <select aria-label="Пропорции изображения" value={item.imageRatio ?? '2:3'}
          onChange={event => change({ imageRatio: event.target.value as SpecialImageRatio })}>
          {specialImageRatios.map(ratio => <option key={ratio} value={ratio}>{ratio}</option>)}
        </select>
        {src && <button type="button" aria-label="Убрать изображение" onClick={() => change({ imageKey: '' })}>×</button>}
      </div>}
      title={<input className={styles.editable} aria-label="Название карточки" placeholder="Название" value={item.title}
        onChange={event => change({ title: event.target.value })} />}
      description={<textarea className={styles.editable} aria-label="Описание карточки" placeholder="Описание"
        rows={2} value={item.description} onChange={event => change({ description: event.target.value })} />}
      taglines={<CardTaglineEditor items={item.taglines ?? []} onChange={taglines => change({ taglines })} />}
      rating={<input className={`${styles.editable} ${styles.rating}`} aria-label="Рейтинг карточки"
        placeholder="—" value={item.rating} onChange={event => change({ rating: event.target.value })} />}
      links={<div className={styles.links}>
        {item.links.map((link, index) => (
          <div className={styles.link} key={index}>
            <input aria-label={`Подпись ссылки ${index + 1}`} className={styles.editable} placeholder="Подпись ссылки"
              value={link.label} onChange={event => changeLink(index, { label: event.target.value })} />
            <button type="button" aria-label={`Удалить ссылку ${index + 1}`}
              onClick={() => change({ links: item.links.filter((_, current) => current !== index) })}>×</button>
            <input aria-label={`Адрес ссылки ${index + 1}`} className={styles.editable} placeholder="https://…" inputMode="url"
              value={link.url} onChange={event => changeLink(index, { url: event.target.value })} />
          </div>
        ))}
        <button type="button" className={styles.textButton}
          onClick={() => change({ links: [...item.links, { label: '', url: '' }] })}>Добавить ссылку</button>
      </div>} />
    {onRemove && <button type="button" className={`${specialAction} mt-1`} onClick={onRemove}>Удалить карточку</button>}
  </div>
}
