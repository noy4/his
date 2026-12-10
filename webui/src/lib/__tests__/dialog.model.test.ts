import { expect, test, vi } from 'vitest'
import { DialogModel } from '../dialog.model'
import type { MouseEvent } from 'react'

test('synchronizes the dialog and ignores a delayed close event after reopening', () => {
  const dialog = {
    open: false,
    showModal: vi.fn(function (this: { open: boolean }) { this.open = true }),
    close: vi.fn(function (this: { open: boolean }) { this.open = false }),
  }
  const onOpen = vi.fn()
  const onClose = vi.fn()
  const model = new DialogModel({ onOpen, onClose })
  model.attach(dialog as unknown as HTMLDialogElement)
  const dispose = model.subscribe()
  model.open()
  model.open()
  expect(onOpen).toHaveBeenCalledTimes(1)
  expect(dialog.open).toBe(true)
  model.close()
  model.close()
  expect(onClose).toHaveBeenCalledTimes(1)
  expect(dialog.open).toBe(false)
  model.open()
  model.handleClose()
  expect(model.isOpen.value).toBe(true)
  expect(dialog.open).toBe(true)
  dialog.open = false
  model.handleClose()
  expect(model.isOpen.value).toBe(false)
  dispose()
  expect(onClose).toHaveBeenCalledTimes(2)
})

test('closes only when the backdrop outside the dialog is clicked', () => {
  const onClose = vi.fn()
  const model = new DialogModel({ onOpen: vi.fn(), onClose })
  const element = { getBoundingClientRect: () => ({ left: 10, right: 110, top: 20, bottom: 120 }) }
  const click = (target: object, clientX: number, clientY: number) =>
    model.handleBackdrop({ target, currentTarget: element, clientX, clientY } as unknown as MouseEvent<HTMLDialogElement>)
  model.open()
  click({}, 0, 0)
  click(element, 10, 20)
  click(element, 109, 119)
  expect(model.isOpen.value).toBe(true)
  expect(onClose).not.toHaveBeenCalled()
  click(element, 110, 50)
  expect(model.isOpen.value).toBe(false)
  expect(onClose).toHaveBeenCalledOnce()
})
