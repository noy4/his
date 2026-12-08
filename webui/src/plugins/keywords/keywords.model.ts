import type { KeywordStats, StatsParams } from '@his/core'
import type { RpcCall } from '@/lib/rpc-transport'
import { INSIGHTS_PAGE_SIZE, InsightsModel } from '@/lib/insights/insights.model'
import { keywordsApi } from './api'

export class KeywordsModel extends InsightsModel<KeywordStats> {
  readonly #api: ReturnType<typeof keywordsApi>

  constructor(rpc: RpcCall) {
    super()
    this.#api = keywordsApi(rpc)
  }

  protected fetchStats(scope: StatsParams): Promise<KeywordStats> {
    return this.#api.stats(scope)
  }

  protected fetchPage(scope: StatsParams, cursor: string | undefined) {
    return this.#api.search({ ...scope, cursor, limit: INSIGHTS_PAGE_SIZE })
  }
}
