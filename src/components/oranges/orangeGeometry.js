import {
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

const scratch = new Vector3()
const peelColor = new Color()
const basePeel = new Color('#f07818')
const deepPeel = new Color('#c2410c')
const lightPeel = new Color('#ffb15c')
const stemTint = new Color('#7ea13a')

function smoothstep(edge0, edge1, value) {
  const span = edge1 - edge0
  if (span === 0) return value >= edge1 ? 1 : 0
  const t = Math.min(1, Math.max(0, (value - edge0) / span))
  return t * t * (3 - 2 * t)
}

function fade(t) {
  return t * t * (3 - 2 * t)
}

function hash3(ix, iy, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 1440662683)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295
}

function noise3(x, y, z) {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const iz = Math.floor(z)
  const tx = fade(x - ix)
  const ty = fade(y - iy)
  const tz = fade(z - iz)
  let value = 0

  for (let dx = 0; dx <= 1; dx += 1) {
    for (let dy = 0; dy <= 1; dy += 1) {
      for (let dz = 0; dz <= 1; dz += 1) {
        const weight = (dx ? tx : 1 - tx) * (dy ? ty : 1 - ty) * (dz ? tz : 1 - tz)
        value += weight * hash3(ix + dx, iy + dy, iz + dz)
      }
    }
  }

  return value * 2 - 1
}

function fbm(x, y, z) {
  return (
    noise3(x, y, z) * 0.56 +
    noise3(x * 2.1 + 5.2, y * 2.1, z * 2.1) * 0.28 +
    noise3(x * 4.3 + 1.7, y * 4.3, z * 4.3) * 0.16
  )
}

function createPeelGeometry(widthSegments, heightSegments) {
  const geometry = new SphereGeometry(1, widthSegments, heightSegments)
  const position = geometry.attributes.position
  const colors = new Float32Array(position.count * 3)

  for (let i = 0; i < position.count; i += 1) {
    scratch.fromBufferAttribute(position, i).normalize()
    const large = noise3(scratch.x * 2.1 + 1.3, scratch.y * 2.1, scratch.z * 2.1)
    const pores = fbm(scratch.x * 7.2, scratch.y * 7.2, scratch.z * 7.2)
    const fine = noise3(scratch.x * 15.5 + 2.4, scratch.y * 15.5, scratch.z * 15.5)
    const navel = Math.exp(-((scratch.y + 0.96) ** 2) * 42)
    const socket = Math.exp(-((scratch.y - 0.98) ** 2) * 55)
    let radius = 1 + large * 0.014 + pores * 0.02 + fine * 0.008
    radius -= navel * 0.08
    radius -= socket * 0.045

    position.setXYZ(
      i,
      scratch.x * radius * 1.035,
      scratch.y * radius * 0.94,
      scratch.z * radius * 0.99
    )

    const blotch = noise3(scratch.x * 1.5 + 2.2, scratch.y * 1.5, scratch.z * 1.5)
    peelColor.copy(basePeel)
    if (blotch >= 0) peelColor.lerp(lightPeel, blotch * 0.38)
    else peelColor.lerp(deepPeel, -blotch * 0.3)
    peelColor.lerp(deepPeel, Math.max(0, -pores) * 0.42 + navel * 0.5)
    peelColor.lerp(stemTint, smoothstep(0.55, 0.96, scratch.y) * 0.42)

    colors[i * 3] = peelColor.r
    colors[i * 3 + 1] = peelColor.g
    colors[i * 3 + 2] = peelColor.b
  }

  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.deleteAttribute('uv')
  geometry.deleteAttribute('normal')
  const welded = mergeVertices(geometry)
  geometry.dispose()
  welded.computeVertexNormals()
  welded.computeBoundingSphere()
  return welded
}

function createStemGeometry(radial) {
  const geometry = new CylinderGeometry(0.016, 0.04, 0.22, radial, 1)
  geometry.translate(0, 0.11, 0)
  return geometry
}

function createLeafGeometry(curveSegments) {
  const shape = new Shape()
  shape.moveTo(0, 0)
  shape.bezierCurveTo(0.18, 0.05, 0.24, 0.24, 0.02, 0.5)
  shape.bezierCurveTo(-0.22, 0.24, -0.16, 0.06, 0, 0)
  const geometry = new ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 1,
    curveSegments,
  })
  geometry.translate(0, 0, -0.006)
  geometry.computeVertexNormals()
  return geometry
}

export function createOrangeGeometries(quality) {
  const high = quality !== 'low'
  return {
    peel: createPeelGeometry(high ? 96 : 56, high ? 72 : 40),
    stem: createStemGeometry(high ? 10 : 6),
    leaf: createLeafGeometry(high ? 12 : 6),
    shadow: new CircleGeometry(1.2, high ? 40 : 20),
  }
}

export function createShadowTexture() {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  const gradient = context.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.04,
    size / 2,
    size / 2,
    size * 0.48
  )
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0.42)')
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, size, size)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.needsUpdate = true
  return texture
}
