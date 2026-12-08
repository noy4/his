import type { IconComponent } from '@/components/icons'
import { cn } from 'cn'
import { AppModel } from '@/app/app'
import { Urls } from '@/views/urls/Urls'
import { Sources } from '@/views/sources/Sources'
import { Visits } from '@/views/visits/Visits'
import { Settings } from '@/views/settings/Settings'
import { VIEW_PLUGINS } from '@/plugins/registry'
import type { ViewPlugin } from '@/plugins/types'
import type { ReactNode } from 'react'
import Cog from '~icons/mdi/cog-outline'
import DatabaseImport from '~icons/mdi/database-import'
import LinkVariant from '~icons/mdi/link-variant'
import History from '~icons/mdi/history'
import { useModel } from './lib/useModel'

type ViewDef = {
  id: string
  label: string
  icon: IconComponent
  content: (props: { app: AppModel }) => ReactNode
}

type NavItem = ViewDef | { type: 'divider' }

function pluginView(plugin: ViewPlugin): ViewDef {
  return {
    id: plugin.name,
    label: plugin.label,
    icon: plugin.icon,
    content: plugin.View,
  }
}

const PRIMARY_PLUGINS = VIEW_PLUGINS.filter((p) => p.category === 'primary').map(pluginView)
const TOOL_PLUGINS = VIEW_PLUGINS.filter((p) => p.category !== 'primary').map(pluginView)

const NAV_ITEMS: NavItem[] = [
  ...PRIMARY_PLUGINS,
  { id: 'visits', label: 'Visits', icon: History, content: Visits },
  { id: 'urls', label: 'URLs', icon: LinkVariant, content: Urls },
  { type: 'divider' },
  ...TOOL_PLUGINS,
  { type: 'divider' },
  { id: 'sources', label: 'Sources', icon: DatabaseImport, content: Sources },
  { id: 'settings', label: 'Settings', icon: Cog, content: Settings },
]

const VIEWS = NAV_ITEMS.filter((item): item is ViewDef => !('type' in item))

export default function App() {
  const app = useModel(() => new AppModel())
  const CurrentView = VIEWS.find((v) => v.id === app.view.value)?.content

  return (
    <Root>
      <HeaderRoot>
        <Brand />
        <ViewNav app={app} />
      </HeaderRoot>
      <MainRoot>
        {CurrentView && (
          <CurrentView app={app} />
        )}
      </MainRoot>
    </Root>
  )
}

// --- components ---

function Root({ children }: { children: ReactNode }) {
  return <div className="flex h-dvh flex-col">{children}</div>
}

// Header

const IS_MAC_ELECTRON = navigator.userAgent.includes('Electron')
  && navigator.userAgent.includes('Mac')

function HeaderRoot({ children }: { children: ReactNode }) {
  return (
    <header
      className={cn(
        'app-drag flex shrink-0 items-center gap-4 border-b px-4 py-2.5',
        IS_MAC_ELECTRON && 'pl-22',
      )}
    >
      {children}
    </header>
  )
}

function Brand() {
  return (
    <span className="inline-flex shrink-0 items-center gap-2 font-semibold">
      <History width={20} height={20} className="text-primary" />
      his
    </span>
  )
}

function ViewNav({ app }: { app: AppModel }) {
  const view = app.view.value

  return (
    <ViewNavRoot>
      {NAV_ITEMS.map((item, i) =>
        'type' in item
          ? <ViewNavDivider key={`divider-${i}`} />
          : (
            <ViewNavItem
              key={item.id}
              view={item}
              active={view === item.id}
              onClick={() => app.setView(item.id)}
            />
          ),
      )}
    </ViewNavRoot>
  )
}

function ViewNavRoot({ children }: { children: ReactNode }) {
  return (
    <nav
      className="flex min-w-0 gap-1 overflow-x-auto rounded-sm bg-bg-3 p-0.5 text-sm scrollbar-none"
      aria-label="View"
    >
      {children}
    </nav>
  )
}

function ViewNavDivider() {
  return <span aria-hidden="true" className="mx-1 h-4 w-px shrink-0 self-center bg-border" />
}

function ViewNavItem({
  view,
  active,
  onClick,
}: {
  view: ViewDef
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded px-3 pl-2.5 py-1 font-medium transition-colors',
        active ? 'bg-bg-2 text-text' : 'text-muted hover:text-text',
      )}
      aria-pressed={active}
      onClick={onClick}
    >
      <view.icon width={15} height={15} />
      {view.label}
    </button>
  )
}

// Main

function MainRoot({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-0 flex-1">
      {children}
    </main>
  )
}
