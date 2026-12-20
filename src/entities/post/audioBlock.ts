export type AudioBlock = {
  type: 'audio'
  key: string
  title: string
  series?: string
  /** Previous manual cover retained when reading a saved block so its media relation can be released. */
  coverKey?: string
}

export function isAudioBlock(value: unknown): value is AudioBlock {
  if (!value || typeof value !== 'object') return false
  const { type, key, title, series, coverKey } = value as Partial<AudioBlock>
  return type === 'audio' && typeof key === 'string' && typeof title === 'string' &&
    (series === undefined || typeof series === 'string') &&
    (coverKey === undefined || typeof coverKey === 'string')
}
