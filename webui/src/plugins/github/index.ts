import type { GithubRpcContract } from '@his/core'
import type { ViewPlugin } from '../types'
import { Github } from './Github'
import { githubMock } from './mock'
import GithubIcon from '~icons/mdi/github'

export const github: ViewPlugin<GithubRpcContract> = {
  name: 'github',
  label: 'GitHub',
  icon: GithubIcon,
  View: Github,
  mock: githubMock,
}
