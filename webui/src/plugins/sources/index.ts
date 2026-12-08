import type { ViewPlugin } from '../types'
import { Sources } from './Sources'
import DatabaseImport from '~icons/mdi/database-import'

export const sources: ViewPlugin = {
  name: 'sources',
  label: 'Sources',
  icon: DatabaseImport,
  category: 'config',
  View: Sources,
}
