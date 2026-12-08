import type { ViewPlugin } from '../types'
import { Settings } from './Settings'
import Cog from '~icons/mdi/cog-outline'

export const settings: ViewPlugin = {
  name: 'settings',
  label: 'Settings',
  icon: Cog,
  category: 'utility',
  View: Settings,
}
