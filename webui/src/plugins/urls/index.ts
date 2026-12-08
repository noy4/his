import type { ViewPlugin } from '../types'
import { Urls } from './Urls'
import LinkIcon from '~icons/mdi/link-variant'

export const urls: ViewPlugin = {
  name: 'urls',
  label: 'URLs',
  icon: LinkIcon,
  category: 'primary',
  View: Urls,
}
