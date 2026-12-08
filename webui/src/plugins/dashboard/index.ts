import type { ViewPlugin } from '../types'
import { Dashboard } from './Dashboard'
import ChartBoxOutline from '~icons/mdi/chart-box-outline'

export const dashboard: ViewPlugin = {
  name: 'dashboard',
  label: 'Dashboard',
  icon: ChartBoxOutline,
  category: 'primary',
  View: Dashboard,
}
