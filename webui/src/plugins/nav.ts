import type { ViewPlugin } from './types'

export type NavItem = ViewPlugin | { type: 'divider' }

// groups render in the order their category first appears in the registry
function groupByCategory(plugins: ViewPlugin[]): ViewPlugin[][] {
  const groups = new Map<string, ViewPlugin[]>()
  for (const plugin of plugins) {
    const category = plugin.category ?? 'tools'
    const group = groups.get(category)
    if (group) group.push(plugin)
    else groups.set(category, [plugin])
  }
  return [...groups.values()]
}

export function navItems(plugins: ViewPlugin[]): NavItem[] {
  return groupByCategory(plugins).flatMap((group, i) => [
    ...(i === 0 ? [] : [{ type: 'divider' as const }]),
    ...group,
  ])
}

export function viewItems(items: NavItem[]): ViewPlugin[] {
  return items.filter((item): item is ViewPlugin => !('type' in item))
}
