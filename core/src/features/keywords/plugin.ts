import { search, stats } from './index.ts'
import type { ServerPlugin } from '../../plugin.ts'
import type { KeywordsRpcContract } from './contract.ts'

export const keywords: ServerPlugin<KeywordsRpcContract> = {
  name: 'keywords',
  handlers: ({ db }) => ({
    'keywords.stats': (params) => stats(db, params),
    'keywords.search': (params) => search(db, params),
  }),
}
