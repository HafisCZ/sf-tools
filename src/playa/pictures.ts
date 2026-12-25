import { escapeHtml } from '@utils/utils'
import { type PlayerModel } from '~/core/models/player'
import { COAT_OF_ARMS_NAME_MIN_SIZE, drawCoatOfArms, getCoatOfArms, loadCoatOfArmsImages, type CoatOfArmsSource } from './coats-of-arms'
import { drawPortrait, getPortrait, loadPortraitImages } from './portraits'

type PortraitSource = Pick<PlayerModel, 'Face' | 'Race' | 'Gender' | 'Class'>

const PORTRAIT_PREFIX = 'portrait:'
const COAT_OF_ARMS_PREFIX = 'coat-of-arms:'

const PLACEHOLDER = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1' height='1'/%3E"

export function getPortraitPicture(data: PortraitSource) {
  const source: PortraitSource = {
    Face: data.Face,
    Race: data.Race,
    Gender: data.Gender,
    Class: data.Class
  }

  return `${PORTRAIT_PREFIX}${JSON.stringify(source)}`
}

export function getCoatOfArmsPicture(data: CoatOfArmsSource) {
  const source: CoatOfArmsSource = {
    coa: data.coa,
    name: data.name
  }

  return `${COAT_OF_ARMS_PREFIX}${JSON.stringify(source)}`
}

export function getPictureHtml(picture: string, style: string) {
  if (!isRenderedImage(picture)) return `<img src="${escapeHtml(picture)}" alt="" style="${style}">`

  return `<img src="${PLACEHOLDER}" data-render-data="${escapeHtml(picture)}" alt="" style="${style}; aspect-ratio: 1">`
}

export async function renderLazyImages(element: HTMLElement, scale = window.devicePixelRatio) {
  await Promise.all(Array.from(element.querySelectorAll<HTMLImageElement>('img[data-render-data]'), (image) => renderLazyImage(image, scale)))
}

async function renderLazyImage(image: HTMLImageElement, scale: number) {
  const picture = image.dataset.renderData as string
  const box = image.getBoundingClientRect()
  const width = image.style.objectFit === 'cover' ? Math.max(box.width, box.height) : Math.min(box.width, box.height)
  const size = `${Math.round(width * scale)} ${scale}`
  if (image.dataset.size === size) return

  image.dataset.size = size

  const url = getDrawnUrl(picture, width, scale) ?? (await renderImage(picture, width, scale))

  if (url && image.dataset.size === size) {
    image.src = url
  }
}

export async function getPictureUrl(picture: string, width: number) {
  return isRenderedImage(picture) ? renderImage(picture, width, window.devicePixelRatio) : picture
}

export function isRenderedImage(picture: string) {
  return picture.startsWith(PORTRAIT_PREFIX) || picture.startsWith(COAT_OF_ARMS_PREFIX)
}

const DRAWINGS = new Map<string, Promise<string | undefined>>()
const DRAWN_URLS = new Map<string, string>()

function getDrawingKey(picture: string, width: number, scale: number) {
  return `${Math.round(width * scale)} ${scale} ${picture}`
}

function getDrawnUrl(picture: string, width: number, scale: number) {
  return DRAWN_URLS.get(getDrawingKey(picture, width, scale))
}

function renderImage(picture: string, width: number, scale: number) {
  const key = getDrawingKey(picture, width, scale)

  let drawing = DRAWINGS.get(key)

  if (!drawing) {
    drawing = createDrawing(picture, width, scale).then((url) => {
      if (url) {
        DRAWN_URLS.set(key, url)
      }

      return url
    })

    DRAWINGS.set(key, drawing)
  }

  return drawing
}

async function createDrawing(picture: string, width: number, scale: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = canvas.width

  if (picture.startsWith(PORTRAIT_PREFIX)) {
    const portrait = getPortrait(JSON.parse(picture.slice(PORTRAIT_PREFIX.length)) as PortraitSource)
    if (!portrait) return undefined

    drawPortrait(canvas, portrait, await loadPortraitImages(portrait))
  } else {
    const coatOfArms = getCoatOfArms(JSON.parse(picture.slice(COAT_OF_ARMS_PREFIX.length)) as CoatOfArmsSource)
    if (!coatOfArms) return undefined

    drawCoatOfArms(canvas, coatOfArms, await loadCoatOfArmsImages(coatOfArms), width >= COAT_OF_ARMS_NAME_MIN_SIZE)
  }

  return new Promise<string | undefined>((resolve) => {
    canvas.toBlob((blob) => resolve(blob ? URL.createObjectURL(blob) : undefined))
  })
}
