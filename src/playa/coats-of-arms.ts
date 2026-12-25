import { type RawGroup } from '~/data/types'
import COATS_OF_ARMS from './coats-of-arms.json'
import { loadImage } from './portraits'

type CoatOfArmsPart = 'helm' | 'supporter' | 'shield' | 'shieldcolor1' | 'shieldcolor2' | 'emblem' | 'banner' | 'helmet' | 'order'

type CoatOfArmsBox = [left: number, top: number, width: number, height: number]

type CoatOfArmsLayer = {
  url: string
  box: CoatOfArmsBox
  color?: string
}

type CoatOfArmsData = {
  size: number
  parts: Record<CoatOfArmsPart, (CoatOfArmsBox | null)[]>
}

export type CoatOfArmsSource = Pick<RawGroup, 'coa' | 'name'>

export type CoatOfArms = {
  name: string
  back: CoatOfArmsLayer[]
  shieldColors: CoatOfArmsLayer[]
  front: CoatOfArmsLayer[]
}

type CoatOfArmsImages = Map<string, HTMLImageElement | null>

const DATA = COATS_OF_ARMS as unknown as CoatOfArmsData

export const COAT_OF_ARMS_SIZE = DATA.size

export const COAT_OF_ARMS_NAME_MIN_SIZE = 64

const CODE_LENGTH = 22
const CODE_PATTERN = /^[0-9A-F]{22}$/

// Blue, red, purple, black, green, yellow, white, brown, gray, dark red, violet, orange, pink
const COLORS = ['#0000ff', '#ff0000', '#b200cc', '#1a1a1a', '#009900', '#ffcc00', '#e5e5e5', '#b26633', '#808080', '#b20000', '#80004d', '#ff9900', '#ffcccc']

export function getCoatOfArms(data: CoatOfArmsSource): CoatOfArms | null {
  const code = data.coa

  if (!code || !CODE_PATTERN.test(code)) {
    return null
  }

  const values = Array.from({ length: CODE_LENGTH / 2 }, (_, index) => parseInt(code.slice(index * 2, index * 2 + 2), 16))
  const shield = values[2]

  // The game does not use the value at index 7
  const back = [toLayer('helm', values[0]), toLayer('supporter', values[1]), toLayer('shield', shield)]
  const front = [toLayer('emblem', values[6], values[10]), toLayer('banner', values[3]), toLayer('helmet', values[4]), toLayer('order', values[5])]

  // A picture we do not have
  if ([...back, ...front].includes(null)) {
    return null
  }

  return {
    name: data.name,
    back: back.filter((layer) => layer !== null),
    shieldColors: [toLayer('shieldcolor1', shield, values[8]), toLayer('shieldcolor2', shield, values[9])].filter((layer) => layer !== null),
    front: front.filter((layer) => layer !== null)
  }
}

export async function loadCoatOfArmsImages(coatOfArms: CoatOfArms): Promise<CoatOfArmsImages> {
  const layers = [...coatOfArms.back, ...coatOfArms.shieldColors, ...coatOfArms.front]
  const images = await Promise.all(layers.map((layer) => loadImage(layer.url)))

  await document.fonts.load(`bold ${NAME_SIZE}px ${NAME_FONT}`, coatOfArms.name)

  return new Map(layers.map((layer, index) => [layer.url, images[index]]))
}

export function drawCoatOfArms(canvas: HTMLCanvasElement, coatOfArms: CoatOfArms, images: CoatOfArmsImages, showName: boolean) {
  const context = canvas.getContext('2d')

  if (!context) return

  context.clearRect(0, 0, canvas.width, canvas.height)

  drawLayers(context, coatOfArms.back, images)
  context.drawImage(createShieldColors(canvas, coatOfArms, images), 0, 0)
  drawLayers(context, coatOfArms.front, images)

  if (showName) {
    drawName(context, coatOfArms.name)
  }
}

function drawLayers(context: CanvasRenderingContext2D, layers: CoatOfArmsLayer[], images: CoatOfArmsImages) {
  const scale = context.canvas.width / DATA.size

  context.imageSmoothingQuality = 'high'

  for (const layer of layers) {
    const image = images.get(layer.url)

    if (image) {
      context.drawImage(layer.color ? tintImage(image, layer.color) : image, layer.box[0] * scale, layer.box[1] * scale, layer.box[2] * scale, layer.box[3] * scale)
    }
  }
}

// Both colors are added up first, drawn one by one the shield shows through where they meet
function createShieldColors(target: HTMLCanvasElement, coatOfArms: CoatOfArms, images: CoatOfArmsImages) {
  const canvas = document.createElement('canvas')
  canvas.width = target.width
  canvas.height = target.height

  const context = canvas.getContext('2d') as CanvasRenderingContext2D
  context.globalCompositeOperation = 'lighter'

  drawLayers(context, coatOfArms.shieldColors, images)

  return canvas
}

function toLayer(part: CoatOfArmsPart, index: number, color?: number): CoatOfArmsLayer | null {
  const box = DATA.parts[part][index]

  if (!box) return null

  return {
    url: `/res/coats-of-arms/${part}_${index}.webp`,
    box: box,
    color: color === undefined ? undefined : (COLORS[color] ?? COLORS[0])
  }
}

function tintImage(image: HTMLImageElement, color: string) {
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight

  const context = canvas.getContext('2d') as CanvasRenderingContext2D
  context.drawImage(image, 0, 0)
  context.globalCompositeOperation = 'source-in'
  context.fillStyle = color
  context.fillRect(0, 0, canvas.width, canvas.height)

  return canvas
}

const NAME_FONT = 'Lato'
const NAME_SIZE = 24
const NAME_TOP = 220
const NAME_WIDTH = 172
const NAME_OUTLINE = 5

function drawName(context: CanvasRenderingContext2D, name: string) {
  const scale = context.canvas.width / DATA.size

  context.save()
  context.scale(scale, scale)

  context.font = `bold ${NAME_SIZE}px ${NAME_FONT}`

  const shrink = Math.min(1, NAME_WIDTH / context.measureText(name).width)

  context.translate(DATA.size / 2, NAME_TOP)
  context.scale(shrink, shrink)

  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.lineJoin = 'round'
  context.lineWidth = NAME_OUTLINE
  context.strokeStyle = '#1a1a1a'
  context.fillStyle = '#ffffff'
  context.strokeText(name, 0, 0)
  context.fillText(name, 0, 0)

  context.restore()
}
