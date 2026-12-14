'use client'

import { useEffect, useState } from 'react'
import { ComboboxSelect } from './ComboboxSelect'

const storageKey = 'phl-special-card-taglines'

function readSuggestions(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    return Array.isArray(stored) ? stored.filter((entry): entry is string => typeof entry === 'string') : []
  } catch {
    return []
  }
}

export function CardTaglineEditor({ items, onChange }: { items: string[]; onChange: (items: string[]) => void }) {
  const [suggestions, setSuggestions] = useState<string[]>([])

  useEffect(() => { setSuggestions(readSuggestions()) }, [])

  async function createTagline(name: string) {
    const options = readSuggestions()
    const choice = options.find(entry => entry.toLowerCase() === name.toLowerCase()) ?? name
    const next = Array.from(new Set([choice, ...options, ...suggestions])).slice(0, 100)
    setSuggestions(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // Suggestions remain available in this editor if browser storage is disabled.
    }
    return { id: choice, name: choice }
  }

  const available = suggestions.filter(suggestion => !items.some(item => item.toLowerCase() === suggestion.toLowerCase()))
  const options = Array.from(new Set([...items, ...available]), name => ({ id: name, name }))

  return <div onFocus={() => setSuggestions(current => Array.from(new Set([...readSuggestions(), ...current])))}>
    <ComboboxSelect label="Тэглайн" placeholder="Поиск или создать тэглайн…" value={items} onChange={onChange}
      options={options} onCreateNew={createTagline} maxLength={50} inlineDropdown />
  </div>
}
