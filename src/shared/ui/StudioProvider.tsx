'use client'

import { Badge, createTheme, MantineProvider, type CSSVariablesResolver } from '@mantine/core'
import { DatesProvider } from '@mantine/dates'
import type { ReactNode } from 'react'
import 'dayjs/locale/ru'

const theme = createTheme({
  fontFamily: 'var(--font-nav, sans-serif)',
  headings: { fontFamily: 'var(--font-nav, sans-serif)' },
  defaultRadius: 0,
  primaryColor: 'studio',
  primaryShade: 6,
  components: { Badge: Badge.extend({ defaultProps: { radius: 0 } }) },
  colors: {
    studio: ['#fbeaea', '#f7d8d8', '#edaeae', '#e08180', '#d65755', '#c9302e',
      'var(--studio-action)', '#a02622', '#801c19', '#631513'],
    dark: ['#fff', '#d4ccce', '#afa5a8', '#857a7d', '#51484a', '#393133',
      '#231d1e', '#181415', '#110d0e', '#0a0708'],
  },
})

const colors: CSSVariablesResolver = () => ({
  variables: {},
  light: {},
  dark: {
    '--mantine-color-body': '#181415',
    '--mantine-primary-color-filled-hover': 'var(--studio-action-hover)',
    '--mantine-primary-color-light-color': 'var(--studio-action-text)',
    '--mantine-primary-color-light': 'var(--studio-action-muted)',
    '--mantine-primary-color-light-hover': 'var(--studio-action-muted)',
  },
})

export function StudioProvider({ children, test = false }: { children: ReactNode; test?: boolean }) {
  return <MantineProvider theme={theme} forceColorScheme="dark" cssVariablesResolver={colors} env={test ? 'test' : 'default'}>
    <DatesProvider settings={{ locale: 'ru' }}>{children}</DatesProvider>
  </MantineProvider>
}
