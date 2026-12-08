import type { ViewPlugin } from '../types'
import { Visits } from './Visits'
import HistoryIcon from '~icons/mdi/history'

export const visits: ViewPlugin = {
  name: 'visits',
  label: 'Visits',
  icon: HistoryIcon,
  category: 'primary',
  View: Visits,
}
