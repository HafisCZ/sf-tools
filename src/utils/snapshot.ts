const dataUrls = new Map<string, Promise<string | null>>()

function readDataUrl(url: string) {
  if (url.startsWith('data:')) return Promise.resolve<string | null>(url)

  let result = dataUrls.get(url)

  if (!result) {
    result = fetch(url)
      .then((response) => (response.ok ? response.blob() : Promise.reject(new Error('The file could not be loaded'))))
      .then(
        (blob) =>
          new Promise<string | null>((resolve, reject) => {
            const reader = new FileReader()

            reader.onload = () => resolve(reader.result as string)
            reader.onerror = () => reject(new Error('The file could not be read'))
            reader.readAsDataURL(blob)
          })
      )
      .catch(() => null)

    dataUrls.set(url, result)
  }

  return result
}

async function inlineUrls(css: string, base: string) {
  let result = css

  for (const match of css.matchAll(/url\("([^"]+)"\)/g)) {
    const data = await readDataUrl(new URL(match[1], base).href)

    if (data) {
      result = result.replace(match[0], `url("${data}")`)
    }
  }

  return result
}

async function readStyles() {
  const rules: string[] = []

  for (const sheet of document.styleSheets) {
    let list: CSSRuleList

    try {
      list = sheet.cssRules
    } catch {
      continue
    }

    for (const rule of list) {
      rules.push(rule instanceof CSSFontFaceRule ? await inlineUrls(rule.cssText, sheet.href ?? document.baseURI) : rule.cssText)
    }
  }

  return rules.join('\n')
}

async function loadImage(url: string) {
  const image = new Image()

  image.src = url

  await image.decode()

  return image
}

function isSame(first: Uint8ClampedArray, second: Uint8ClampedArray) {
  for (let index = 0; index < first.length; index++) {
    if (first[index] !== second[index]) return false
  }

  return true
}

function createContext(width: number, height: number) {
  const canvas = document.createElement('canvas')

  canvas.width = width
  canvas.height = height

  const context = canvas.getContext('2d', { willReadFrequently: true })

  if (!context) throw new Error('The image could not be created')

  return context
}

// The browser reports the picture as loaded before its fonts are, so it is drawn until two draws match
async function drawStable(url: string, context: CanvasRenderingContext2D, draw: (image: HTMLImageElement) => void) {
  const canvas = context.canvas

  let image = await loadImage(url)
  let previous: Uint8ClampedArray | undefined

  for (let attempt = 0; attempt < 5; attempt++) {
    context.clearRect(0, 0, canvas.width, canvas.height)

    draw(image)

    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data

    if (previous && isSame(previous, pixels)) break

    previous = pixels

    await new Promise((resolve) => setTimeout(resolve, 50))

    image = await loadImage(url)
  }

  return image
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, function (_, index) {
  let value = index

  for (let bit = 0; bit < 8; bit++) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
  }

  return value >>> 0
})

function createChunk(type: string, data: Uint8Array) {
  const chunk = new Uint8Array(12 + data.length)
  const view = new DataView(chunk.buffer)

  view.setUint32(0, data.length)

  for (let index = 0; index < 4; index++) {
    chunk[4 + index] = type.charCodeAt(index)
  }

  chunk.set(data, 8)

  let crc = 0xffffffff

  for (let index = 4; index < 8 + data.length; index++) {
    crc = CRC_TABLE[(crc ^ chunk[index]) & 0xff] ^ (crc >>> 8)
  }

  view.setUint32(8 + data.length, (crc ^ 0xffffffff) >>> 0)

  return chunk
}

// A picture taller than a canvas is drawn in slices and written as a PNG file by hand
async function drawSlices(url: string, width: number, height: number) {
  const sliceHeight = 4096
  const context = createContext(width, Math.min(sliceHeight, height))
  const image = await drawStable(url, context, (picture) => context.drawImage(picture, 0, 0))

  const header = new Uint8Array(13)
  const headerView = new DataView(header.buffer)

  headerView.setUint32(0, width)
  headerView.setUint32(4, height)
  header.set([8, 6, 0, 0, 0], 8)

  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), createChunk('IHDR', header)]
  const stream = new CompressionStream('deflate')
  const writer = stream.writable.getWriter()
  const reader = stream.readable.getReader()

  const reading = (async () => {
    for (;;) {
      const result = await reader.read()

      if (result.done) break

      parts.push(createChunk('IDAT', result.value))
    }
  })()

  const stride = 4 * width

  for (let top = 0; top < height; top += sliceHeight) {
    const rows = Math.min(sliceHeight, height - top)

    context.clearRect(0, 0, width, sliceHeight)
    context.drawImage(image, 0, -top)

    const pixels = context.getImageData(0, 0, width, rows).data
    const lines = new Uint8Array(rows * (1 + stride))

    for (let row = 0; row < rows; row++) {
      lines.set(pixels.subarray(row * stride, (row + 1) * stride), row * (1 + stride) + 1)
    }

    await writer.write(lines)
  }

  await writer.close()
  await reading

  parts.push(createChunk('IEND', new Uint8Array(0)))

  return new Blob(parts, { type: 'image/png' })
}

export async function captureElement(element: HTMLElement, scale: number) {
  const box = element.getBoundingClientRect()
  const width = Math.ceil(box.width)
  const height = Math.ceil(box.height)

  if (width === 0 || height === 0) throw new Error('The image could not be created')

  const parentStyle = getComputedStyle(element.parentElement ?? document.body)
  const clone = element.cloneNode(true) as HTMLElement

  clone.style.margin = '0'

  for (const image of clone.querySelectorAll('img')) {
    const data = await readDataUrl(new URL(image.getAttribute('src') ?? '', document.baseURI).href)

    if (data) {
      image.setAttribute('src', data)
    } else {
      image.removeAttribute('src')
    }
  }

  const wrapper = document.createElement('div')
  const styles = document.createElement('style')

  styles.textContent = await readStyles()

  wrapper.style.fontFamily = parentStyle.fontFamily
  wrapper.style.fontSize = parentStyle.fontSize
  wrapper.style.fontWeight = parentStyle.fontWeight
  wrapper.style.lineHeight = parentStyle.lineHeight
  wrapper.style.color = parentStyle.color
  wrapper.append(styles, clone)

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject x="0" y="0" width="100%" height="100%">${new XMLSerializer().serializeToString(wrapper)}</foreignObject></svg>`
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

  const maxSize = 16384
  const ratio = [scale, 1].find((value) => width * value <= maxSize && height * value <= maxSize)

  if (ratio === undefined) return drawSlices(url, width, height)

  const context = createContext(Math.ceil(width * ratio), Math.ceil(height * ratio))
  const canvas = context.canvas

  await drawStable(url, context, (image) => context.drawImage(image, 0, 0, canvas.width, canvas.height))

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The image could not be created'))))
  })
}
