import { cn } from 'cn'
import { AppModel } from '@/app/app'
import { navItems, viewItems } from '@/plugins/nav'
import { VIEW_PLUGINS } from '@/plugins/registry'
import type { ViewPlugin } from '@/plugins/types'
import type { ReactNode } from 'react'
import History from '~icons/mdi/history'
import { useModel } from './lib/useModel'

const NAV_ITEMS = navItems(VIEW_PLUGINS)
const VIEWS = viewItems(NAV_ITEMS)
const VIEW_NAMES = VIEWS.map((view) => view.name)

export default function App() {
  const app = useModel(() => new AppModel({ views: VIEW_NAMES }))
  const CurrentView = VIEWS.find((v) => v.name === app.route.view.value)?.View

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
  const view = app.route.view.value

  return (
    <ViewNavRoot>
      {NAV_ITEMS.map((item, i) =>
        'type' in item
          ? <ViewNavDivider key={`divider-${i}`} />
          : (
            <ViewNavItem
              key={item.name}
              view={item}
              active={view === item.name}
              onClick={() => app.route.set(item.name)}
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
  view: ViewPlugin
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
