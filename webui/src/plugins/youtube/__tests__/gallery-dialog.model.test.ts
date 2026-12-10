import { expect, test, vi } from 'vitest'
import { GalleryDialogModel } from '../gallery-dialog.model'

test('synchronizes the dialog and ignores a delayed close event after reopening', () => {
  const dialog = {
    open: false,
    showModal: vi.fn(function (this: { open: boolean }) { this.open = true }),
    close: vi.fn(function (this: { open: boolean }) { this.open = false }),
  }
  const onOpen = vi.fn()
  const onClose = vi.fn()
  const model = new GalleryDialogModel({ onOpen, onClose })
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
