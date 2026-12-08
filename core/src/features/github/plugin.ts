import { search, stats } from './index.ts'
import type { ServerPlugin } from '../../plugin.ts'
import type { GithubRpcContract } from './contract.ts'

export const github: ServerPlugin<GithubRpcContract> = {
  name: 'github',
  handlers: ({ db }) => ({
    'github.stats': (params) => stats(db, params),
    'github.search': (params) => search(db, params),
  }),
}
