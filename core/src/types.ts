// https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/history/TransitionType
export const TRANSITIONS = [
  'link',
  'typed',
  'auto_bookmark',
  'auto_subframe',
  'manual_subframe',
  'generated',
  'auto_toplevel',
  'form_submit',
  'reload',
  'keyword',
  'keyword_generated',
] as const

export type Transition = (typeof TRANSITIONS)[number]

export type EpochMs = number

/** One cursor-paged slice of a list query. */
export interface Page<T> {
  items: T[]
  nextCursor: string | null
}

export interface HistoryItem {
  id: number
  url: string
  title: string
  visitCount: number
  typedCount: number
  firstVisit: EpochMs
  lastVisit: EpochMs
}

export interface VisitItem {
  id: number
  urlId: number
  transition: Transition
  visitTime: EpochMs
}

export type HistoryVisit = VisitItem & {
  url: string
  title: string
  /** Cumulative URL visits, independent of the selected visit range. */
  visitCount: number
}

/** per-(day, url) visit count and latest visit time, for the daily charts */
export interface DayVisitRow {
  day: string
  url: string
  title: string | null
  visits: number
  lastVisit: EpochMs
}

export type SourceKind = 'chromium' | 'firefox' | 'safari' | 'takeout'

// id semantics: rowid is comparable, hash is not
export type IdMode = 'rowid' | 'hash'

// one visit parsed from a browser source
export interface NormalizedVisit {
  sourceVisitId: number
  url: string
  title: string | null
  visitTime: EpochMs
  transition: Transition
}

export interface SyncCheckpoint {
  sourceProfileId: number
  lastSourceVisitId: number
  sourceIdOffset: number
  lastRunAt: EpochMs | null
}

export interface RegisteredSource {
  browser: string
  profile: string
  sourcePath: string
  /** listing aggregates over the profile's visits (sources.list) */
  visits: number
  lastVisit: EpochMs | null
  lastRunAt: EpochMs | null
  /** Estimated change since last sync from source file mtimes and sizes, not a guarantee of new visits. */
  pending: boolean
}

export type SourceEntry = RegisteredSourceEntry | UnregisteredSourceEntry

export type RegisteredSourceEntry = RegisteredSource & {
  registered: true
}

export type UnregisteredSourceEntry = {
  browser: string
  profile: string
  sourcePath: string
  registered: false
}

// one sync execution — returned by runSync / sync.run RPC
export interface SyncSummary {
  startedAt: EpochMs
  finishedAt: EpochMs
  attempted: number
  failures: number
  skipped: number
  insertedVisits: number
  touchedUrls: number
  /** one line per failed target ("<browser> · <profile>: <message>") */
  errors: string[]
}

// how to run a sync — CLI flags, sync.run RPC params, runner invocations
export interface SyncOptions {
  /** limit targets: "browser" or "browser:profile" */
  targets?: string[]
  /** bypass the change gate and rescan every source visit (dedup; no deletions) */
  rescan?: boolean
}
