import type { ViewPlugin } from './types'
import { dashboard } from './dashboard'
import { github } from './github'
import { keywords } from './keywords'
import { settings } from './settings'
import { sources } from './sources'
import { urls } from './urls'
import { visits } from './visits'
import { youtube } from './youtube'

export const VIEW_PLUGINS: ViewPlugin[] = [
  dashboard,
  visits,
  urls,
  keywords,
  github,
  youtube,
  sources,
  settings,
]
