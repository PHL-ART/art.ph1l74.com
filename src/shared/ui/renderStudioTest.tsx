import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { StudioProvider } from './StudioProvider'

export function renderStudioTest(component: ReactElement) {
  return render(component, { wrapper: ({ children }) => <StudioProvider test>{children}</StudioProvider> })
}
