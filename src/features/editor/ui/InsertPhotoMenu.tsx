'use client'

import { ActionIcon, Menu } from '@mantine/core'
import { photoCollectionLabels, type PhotoCollectionLayout } from '@/entities/post/photoCollection'

export type PhotoInsert = 'image' | PhotoCollectionLayout
const options: [PhotoInsert, string][] = [
  ['image', 'Фотография'],
  ['carousel', photoCollectionLabels.carousel],
  ['grid', photoCollectionLabels.grid],
  ['slideshow', photoCollectionLabels.slideshow],
]

export function InsertPhotoMenu({ onSelect }: { onSelect: (type: PhotoInsert) => void }) {
  return <Menu position="bottom-end" width={175}>
    <Menu.Target>
      <ActionIcon size={32} variant="subtle" color="dark.2" aria-label="Картинки" title="Картинки">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <path d="M21 15l-5-5L5 21" />
        </svg>
      </ActionIcon>
    </Menu.Target>
    <Menu.Dropdown>
      {options.map(([type, label]) => <Menu.Item key={type} onClick={() => onSelect(type)}>{label}</Menu.Item>)}
    </Menu.Dropdown>
  </Menu>
}
