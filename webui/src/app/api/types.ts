import type { SearchPage, SearchParams, SearchVisitsPage, SettingsInfo, SettingsPatch, SourceEntry, Stats, StatsParams, SyncOptions, SyncSummary } from '@his/core'

export type {
  HistoryItem, HistoryVisit, RegisteredSource, SearchPage, SearchParams, SearchVisitsPage, SettingsInfo, SettingsPatch, SourceEntry, Stats, SyncSummary, Transition, VisitItem
} from '@his/core'

export type SyncRunParams = SyncOptions

/** core RPC methods; plugins add their own namespaces */
export interface CoreRpc {
  history: {
    stats(params?: StatsParams): Promise<Stats>
    search(params: SearchParams): Promise<SearchPage>
    searchVisits(params: SearchParams): Promise<SearchVisitsPage>
  }
  sources: {
    list(): Promise<SourceEntry[]>
  }
  sync: {
    run(params: SyncRunParams): Promise<SyncSummary>
    status(): Promise<SyncSummary | null>
  }
  settings: {
    get(): Promise<SettingsInfo>
    set(params: SettingsPatch): Promise<SettingsInfo>
  }
}
