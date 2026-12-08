import type { ViewPlugin } from './types'
import { dashboard } from './dashboard'
import { github } from './github'
import { keywords } from './keywords'
import { visits } from './visits'
import { youtube } from './youtube'

export const VIEW_PLUGINS: ViewPlugin[] = [
  dashboard,
  visits,
  keywords,
  github,
  youtube,
]
