import type { SettingValue } from './define.ts'
import { HIDDEN_PATTERNS_KEY, hiddenPatternsSetting } from './hidden.ts'
import { SYNC_TARGETS_KEY, syncTargetsSetting } from './sync-targets.ts'
import type { SettingsValues } from './types.ts'

// key = settings KV key
export const SETTINGS = {
  [HIDDEN_PATTERNS_KEY]: hiddenPatternsSetting,
  [SYNC_TARGETS_KEY]: syncTargetsSetting,
}

type AssertTrue<T extends true> = T
type SameKeys<A, B> = [keyof A] extends [keyof B]
  ? [keyof B] extends [keyof A] ? true : false
  : false

type RegisteredValues = {
  [K in keyof typeof SETTINGS]?: SettingValue<(typeof SETTINGS)[K]>
}

/** Compile-time guard: types.ts lists exactly the registered setting keys. */
export type SettingsRegistryMatch = AssertTrue<SameKeys<SettingsValues, RegisteredValues>>

export type SettingsKey = keyof typeof SETTINGS
export const SETTINGS_KEYS = Object.keys(SETTINGS) as SettingsKey[]
