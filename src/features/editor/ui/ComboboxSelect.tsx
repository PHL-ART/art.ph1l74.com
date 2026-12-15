'use client'

import { MultiSelect, Select, TagsInput, type TagsInputProps } from '@mantine/core'
import { useState } from 'react'

export interface ComboboxOption {
  id: string
  name: string
  slug?: string
}

interface Props {
  value: string[]
  onChange: (ids: string[]) => void
  options: ComboboxOption[]
  onCreateNew?: (name: string) => Promise<ComboboxOption>
  placeholder?: string
  label?: string
  multiple?: boolean
  disabled?: boolean
  autoFocus?: boolean
  maxLength?: number
  withinPortal?: boolean
  tagsClassNames?: TagsInputProps['classNames']
}

export function ComboboxSelect({ value, onChange, options, onCreateNew, label, multiple = true, disabled,
  autoFocus, maxLength, withinPortal = true, tagsClassNames, placeholder = 'Поиск или создание…' }: Props) {
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')
  const nameCounts = new Map<string, number>()
  for (const { name } of options) {
    const key = name.toLowerCase()
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1)
  }
  // В старых записях названия могут совпадать, хотя идентификаторы разные.
  const data = options.map(({ id, name, slug }) => ({
    value: id,
    label: (nameCounts.get(name.toLowerCase()) ?? 0) > 1 ? `${name} (${slug ?? id})` : name,
  }))
  const common = { 'aria-label': label, placeholder, disabled, autoFocus,
    maxDropdownHeight: 200, comboboxProps: { withinPortal } }

  if (!onCreateNew) {
    const search = { ...common, data, searchable: true, nothingFoundMessage: 'Ничего не найдено' }
    return multiple
      ? <MultiSelect {...search} hidePickedOptions value={value} onChange={onChange} />
      : <Select {...search} clearable clearButtonProps={{ 'aria-label': 'Очистить' }}
          value={value[0] ?? null} onChange={id => onChange(id ? [id] : [])} />
  }

  const names = value.map(id => data.find(option => option.value === id)?.label ?? id)

  async function changeNames(next: string[]) {
    if (!onCreateNew || creating) return
    const added = next.find(name => !names.includes(name))
    const known = next.flatMap(name => {
      const option = data.find(item => item.label.toLowerCase() === name.toLowerCase())
      return option ? [option.value] : value.includes(name) ? [name] : []
    })
    if (added && known.length < next.length) {
      setCreating(true)
      setError('')
      try {
        const created = await onCreateNew(added)
        onChange(Array.from(new Set([...known, created.id])))
      } catch {
        setError('Не удалось создать метку. Повторите попытку.')
      } finally {
        setCreating(false)
      }
    } else {
      setError('')
      onChange(Array.from(new Set(known)))
    }
  }

  return <TagsInput {...common} data={data.map(option => option.label)} classNames={tagsClassNames}
    value={names} maxLength={maxLength} splitChars={[]} acceptValueOnBlur={false} readOnly={creating}
    error={error || undefined} onChange={next => void changeNames(next)} />
}
