import { search, stats } from './index.ts'
import type { ServerPlugin } from '../../plugin.ts'
import type { YoutubeRpcContract } from './contract.ts'

export const youtube: ServerPlugin<YoutubeRpcContract> = {
  name: 'youtube',
  handlers: ({ db }) => ({
    'youtube.stats': (params) => stats(db, params),
    'youtube.search': (params) => search(db, params),
  }),
}
