import type { YoutubeRpcContract } from '@his/core'
import type { ViewPlugin } from '../types'
import { Youtube } from './Youtube'
import { youtubeMock } from './mock'
import YoutubeIcon from '~icons/mdi/youtube'

export const youtube: ViewPlugin<YoutubeRpcContract> = {
  name: 'youtube',
  label: 'YouTube',
  icon: YoutubeIcon,
  View: Youtube,
  mock: youtubeMock,
}
