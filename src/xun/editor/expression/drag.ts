import { shallowRef } from 'vue'
import { type SlotAddress } from '~/xun/configuration/block-expression'
import type { TableBlock } from '~/xun/configuration/types'
import { type BlockExpressionWorkspace } from './workspace'

type GroupMove = {
  group: number
  target: number
  offset: number
  size: number
}

type GroupBox = {
  top: number
  bottom: number
}

function findSlot(workspace: BlockExpressionWorkspace, x: number, y: number): SlotAddress | null {
  let element = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-expression-slot]')
  if (!element || !workspace.area.value?.contains(element)) return null

  while (element) {
    const address = {
      parent: element.dataset.expressionParent || null,
      index: Number(element.dataset.expressionSlot)
    }

    if (workspace.canDrop(address)) {
      return address
    }

    element = element.parentElement?.closest<HTMLElement>('[data-expression-slot]')
  }

  return null
}

export function followPointer(event: PointerEvent, follow: (moveEvent: PointerEvent) => void) {
  const stop = () => {
    document.removeEventListener('pointermove', follow)
    document.removeEventListener('pointerup', stop)
    document.removeEventListener('pointercancel', stop)
  }

  event.preventDefault()

  document.addEventListener('pointermove', follow)
  document.addEventListener('pointerup', stop)
  document.addEventListener('pointercancel', stop)
}

export function getSurfacePoint(area: Element | null | undefined, x: number, y: number) {
  const surface = area?.querySelector<HTMLElement>('[data-expression-surface]')
  if (!surface) return { x: 0, y: 0 }

  const box = surface.getBoundingClientRect()
  const zoom = Number(surface.dataset.expressionSurface)

  return {
    x: (x - box.left) / zoom,
    y: (y - box.top) / zoom
  }
}

export function startBlockDrag(workspaces: BlockExpressionWorkspace[], event: PointerEvent, block: TableBlock, isNew: boolean) {
  if (event.button !== 0 || workspaces.length === 0) return

  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const offsetX = event.clientX - box.left
  const offsetY = event.clientY - box.top

  let workspace = workspaces[0]
  let started = false

  const move = (moveEvent: PointerEvent) => {
    if (!started && Math.hypot(moveEvent.clientX - event.clientX, moveEvent.clientY - event.clientY) < 5) return

    started = true

    moveEvent.preventDefault()
    window.getSelection()?.removeAllRanges()

    const element = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY)
    const over = workspaces.find((entry) => entry.area.value?.contains(element))

    if (over && over !== workspace) {
      workspace.drag.value = null
      workspace.dropAddress.value = null
      workspace = over
    }

    if (!workspace.drag.value) {
      workspace.closeMenus()
      workspace.drag.value = {
        block,
        isNew
      }
    }

    workspace.dragPosition.value = {
      x: moveEvent.clientX - offsetX,
      y: moveEvent.clientY - offsetY
    }

    workspace.dropAddress.value = findSlot(workspace, moveEvent.clientX, moveEvent.clientY)
  }

  const finish = () => {
    document.removeEventListener('pointermove', move)
    document.removeEventListener('pointerup', drop)
    document.removeEventListener('pointercancel', finish)
    document.removeEventListener('keydown', cancel, true)

    workspace.drag.value = null
    workspace.dropAddress.value = null
  }

  const cancel = (keyEvent: KeyboardEvent) => {
    if (keyEvent.key === 'Escape') {
      finish()
    }
  }

  const drop = (upEvent: PointerEvent) => {
    const dragged = workspace.drag.value
    const address = workspace.dropAddress.value

    finish()

    if (!dragged) return

    const swallow = (clickEvent: MouseEvent) => clickEvent.stopPropagation()

    window.addEventListener('click', swallow, { capture: true })
    setTimeout(() => window.removeEventListener('click', swallow, { capture: true }))

    const element = document.elementFromPoint(upEvent.clientX, upEvent.clientY)
    const point = getSurfacePoint(workspace.area.value, upEvent.clientX - offsetX, upEvent.clientY - offsetY)

    if (address) {
      workspace.dropBlock(address, block, isNew, point)
    } else if (workspace.area.value?.contains(element)) {
      workspace.placeLooseBlock(block, isNew, point)
    }
  }

  document.addEventListener('pointermove', move)
  document.addEventListener('pointerup', drop)
  document.addEventListener('pointercancel', finish)
  document.addEventListener('keydown', cancel, true)
}

export function useGroupDrag(drop: (from: number, to: number) => void) {
  const move = shallowRef<GroupMove | null>(null)

  function getBoxes(piece: HTMLElement, area: Element | null) {
    const boxes: GroupBox[] = []

    for (const cell of piece.querySelectorAll<HTMLElement>(':scope > [data-group]')) {
      const group = Number(cell.dataset.group)
      const box = cell.getBoundingClientRect()
      const top = getSurfacePoint(area, 0, box.top).y
      const bottom = getSurfacePoint(area, 0, box.bottom).y

      boxes[group] = {
        top: Math.min(boxes[group]?.top ?? top, top),
        bottom: Math.max(boxes[group]?.bottom ?? bottom, bottom)
      }
    }

    return boxes
  }

  function start(event: PointerEvent, group: number) {
    const piece = (event.currentTarget as HTMLElement).parentElement?.closest<HTMLElement>('[data-block-form]')
    if (!piece || event.button !== 0) return

    event.preventDefault()
    event.stopPropagation()

    const area = piece.closest('[data-expression-workspace]')
    const boxes = getBoxes(piece, area)
    const own = boxes[group]
    const neighbor = boxes[group + 1] ?? boxes[group - 1]
    if (!neighbor) return

    const gap = group + 1 < boxes.length ? neighbor.top - own.bottom : own.top - neighbor.bottom
    const origin = getSurfacePoint(area, 0, event.clientY).y

    const follow = (moveEvent: PointerEvent) => {
      const lowest = boxes[0].top - own.top
      const highest = boxes[boxes.length - 1].bottom - own.bottom
      const offset = Math.min(highest, Math.max(lowest, getSurfacePoint(area, 0, moveEvent.clientY).y - origin))

      const above = boxes.filter((box, index) => index < group && own.top + offset < (box.top + box.bottom) / 2).length
      const below = boxes.filter((box, index) => index > group && own.bottom + offset > (box.top + box.bottom) / 2).length

      move.value = {
        group,
        target: group - above + below,
        offset,
        size: own.bottom - own.top + gap
      }
    }

    const finish = () => {
      document.removeEventListener('pointermove', follow)
      document.removeEventListener('pointerup', commit)
      document.removeEventListener('pointercancel', finish)
      document.removeEventListener('keydown', cancel, true)

      move.value = null
    }

    const commit = () => {
      const target = move.value?.target ?? group

      finish()

      if (target !== group) {
        drop(group, target)
      }
    }

    const cancel = (keyEvent: KeyboardEvent) => {
      if (keyEvent.key === 'Escape') {
        keyEvent.stopPropagation()
        finish()
      }
    }

    document.addEventListener('pointermove', follow)
    document.addEventListener('pointerup', commit)
    document.addEventListener('pointercancel', finish)
    document.addEventListener('keydown', cancel, true)
  }

  function getStyle(group: number | undefined) {
    const current = move.value
    if (!current || group === undefined) return undefined

    if (group === current.group) {
      return {
        transform: `translateY(${current.offset}px)`,
        zIndex: 1
      }
    }

    const isBetween = group > Math.min(current.group, current.target - 1) && group < Math.max(current.group, current.target + 1)

    return {
      transform: isBetween ? `translateY(${group > current.group ? -current.size : current.size}px)` : 'none',
      transition: 'transform 120ms ease-out'
    }
  }

  return {
    move,
    start,
    getStyle
  }
}
