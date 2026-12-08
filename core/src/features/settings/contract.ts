import type { SettingsInfo, SettingsPatch } from './types.ts'

/** RPC methods owned by the settings feature. */
export interface SettingsRpcContract {
  'settings.get': { params: undefined; result: SettingsInfo }
  'settings.set': { params: SettingsPatch; result: SettingsInfo }
}

declare module '../../rpc-contract.ts' {
  interface RpcContract extends SettingsRpcContract {}
}
