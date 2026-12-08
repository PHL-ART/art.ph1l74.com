'use client'

import { createContext, useContext, type ReactNode } from 'react'

const MediaBaseContext = createContext('')

export function MediaBaseProvider({ base, children }: { base: string; children: ReactNode }) {
  return <MediaBaseContext.Provider value={base}>{children}</MediaBaseContext.Provider>
}

export function useMediaBaseUrl() {
  return useContext(MediaBaseContext)
}
