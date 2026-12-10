import { effect, signal } from '@preact/signals-react'
import type { MouseEvent } from 'react'

export class DialogModel {
  readonly isOpen = signal(false)
  readonly #element = signal<HTMLDialogElement | null>(null)
  readonly #onOpen: () => void
  readonly #onClose: () => void

  constructor({ onOpen, onClose }: { onOpen: () => void; onClose: () => void }) {
    this.#onOpen = onOpen
    this.#onClose = onClose
  }

  attach = (element: HTMLDialogElement | null): void => {
    this.#element.value = element
  }

  open = (): void => {
    if (this.isOpen.value) return
    this.isOpen.value = true
    this.#onOpen()
  }

  close = (): void => {
    if (!this.isOpen.value) return
    this.isOpen.value = false
    this.#onClose()
  }

  handleClose = (): void => {
    const element = this.#element.value
    if (element && !element.open) this.close()
  }

  handleBackdrop = (event: MouseEvent<HTMLDialogElement>): void => {
    const element = event.currentTarget
    if (event.target !== element) return
    const { left, right, top, bottom } = element.getBoundingClientRect()
    if (event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom) this.close()
  }

  subscribe(): () => void {
    const dispose = effect(() => {
      const element = this.#element.value
      const isOpen = this.isOpen.value
      if (!element) return
      if (isOpen && !element.open) element.showModal()
      else if (!isOpen && element.open) element.close()
    })
    return () => {
      dispose()
      const element = this.#element.value
      if (element?.open) element.close()
      this.close()
    }
  }
}
