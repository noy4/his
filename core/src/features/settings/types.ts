/** Values stored in the settings table, keyed by the settings registry. */
export interface SettingsValues {
  hidden_patterns?: string[]
  sync_targets?: string[]
}

/** Derived stats returned with the stored values. */
export interface SettingsStats {
  hidden_url_count: number
}

export type SettingsInfo = SettingsValues & SettingsStats
export type SettingsPatch = SettingsValues
