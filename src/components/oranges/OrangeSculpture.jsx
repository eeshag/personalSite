import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import {
  Color,
  DoubleSide,
  Euler,
  MathUtils,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three'
import {
  createOrangeGeometries,
  createShadowTexture,
} from './orangeGeometry'
import './OrangeSculpture.css'

const Y_AXIS = new Vector3(0, 1, 0)

function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => (
    typeof window !== 'undefined' ? window.matchMedia(query).matches : false
  ))

  useEffect(() => {
    const media = window.matchMedia(query)
    const onChange = () => setMatches(media.matches)
    onChange()
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [query])

  return matches
}

function createMaterials(mobile, shadowMap) {
  const peel = new MeshPhysicalMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.58,
    metalness: 0,
    clearcoat: mobile ? 0.18 : 0.4,
    clearcoatRoughness: 0.48,
    envMapIntensity: 1,
    specularIntensity: 0.28,
    specularColor: new Color('#fff4e4'),
    dithering: true,
  })

  const stem = new MeshStandardMaterial({
    color: new Color('#6a4424'),
    roughness: 0.78,
    metalness: 0,
    envMapIntensity: 0.45,
  })

  const leaf = new MeshPhysicalMaterial({
    color: new Color('#4f9a34'),
    roughness: 0.42,
    metalness: 0,
    clearcoat: mobile ? 0.2 : 0.48,
    clearcoatRoughness: 0.24,
    envMapIntensity: 0.85,
    side: DoubleSide,
  })

  const shadow = new MeshBasicMaterial({
    map: shadowMap,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  })

  return { peel, stem, leaf, shadow }
}

function StudioLights({ mobile }) {
  return (
    <Environment
      frames={mobile ? 2 : 4}
      resolution={mobile ? 128 : 256}
      environmentIntensity={1.08}
      background={false}
    >
      <Lightformer form="rect" intensity={2.6} color="#fffaf4" position={[0, 2.4, 3.4]} scale={[6.4, 3.2, 1]} />
      <Lightformer form="rect" intensity={2.1} color="#ffffff" position={[1.8, 1.5, 2.6]} scale={[0.35, 2.6, 1]} />
      <Lightformer form="rect" intensity={0.85} color="#d5e4ff" position={[-3.6, 0.6, 1.2]} scale={[2.2, 3.4, 1]} />
      <Lightformer form="rect" intensity={1.15} color="#ffe4c2" position={[0, -2.4, 2.2]} scale={[5.2, 1.1, 1]} />
      <Lightformer form="rect" intensity={0.4} color="#161616" position={[0, 0.2, -4.2]} scale={[6, 4.2, 1]} />
    </Environment>
  )
}

function measureScroll(element, motion) {
  const rect = element.getBoundingClientRect()
  const view = window.innerHeight || 1
  const total = Math.max(rect.height + view, 1)
  const progress = Math.min(1, Math.max(0, (view - rect.top) / total))
  const now = performance.now()
  const dt = (now - motion.lastTime) / 1000
  if (motion.ready && dt > 0 && dt < 0.25) {
    motion.scrollVelocity = Math.min(1.8, Math.abs(progress - motion.scroll) / dt)
  }
  motion.scroll = progress
  motion.lastTime = now
  motion.ready = true
}

function OrangeModel({ reducedMotion, mobile, scrollRef, rootRef }) {
  const group = useRef(null)
  const shadow = useRef(null)
  const quality = mobile ? 'low' : 'high'
  const geometries = useMemo(() => createOrangeGeometries(quality), [quality])
  const shadowMap = useMemo(() => createShadowTexture(), [])
  const materials = useMemo(
    () => createMaterials(mobile, shadowMap),
    [mobile, shadowMap]
  )
  const motion = useMemo(() => ({
    pointerX: 0,
    pointerY: 0,
    scroll: 0,
    scrollVelocity: 0,
    lastTime: 0,
    ready: false,
    time: 0,
    dampedX: 0,
    dampedY: 0,
    dampedScroll: 0,
    dampedSpeed: 0,
    angle: 0.45,
    base: new Quaternion(),
    mouse: new Quaternion(),
    scrollQ: new Quaternion(),
    floatQ: new Quaternion(),
    mouseEuler: new Euler(0, 0, 0, 'YXZ'),
    scrollEuler: new Euler(0, 0, 0, 'YXZ'),
    floatEuler: new Euler(0, 0, 0, 'YXZ'),
  }), [])

  useEffect(() => () => {
    geometries.peel.dispose()
    geometries.stem.dispose()
    geometries.leaf.dispose()
    geometries.shadow.dispose()
    shadowMap.dispose()
    materials.peel.dispose()
    materials.stem.dispose()
    materials.leaf.dispose()
    materials.shadow.dispose()
  }, [geometries, shadowMap, materials])

  useEffect(() => {
    if (reducedMotion) return undefined

    const onPointer = (event) => {
      const width = window.innerWidth || 1
      const height = window.innerHeight || 1
      motion.pointerX = Math.min(1, Math.max(-1, (event.clientX / width) * 2 - 1))
      motion.pointerY = Math.min(1, Math.max(-1, (event.clientY / height) * 2 - 1))
    }

    const onScroll = () => {
      const element = (scrollRef && scrollRef.current) || rootRef.current
      if (!element) return
      measureScroll(element, motion)
    }

    motion.lastTime = performance.now()
    window.addEventListener('pointermove', onPointer, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()

    return () => {
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('scroll', onScroll)
    }
  }, [reducedMotion, motion, scrollRef, rootRef])

  useLayoutEffect(() => {
    const object = group.current
    if (!object) return
    motion.base.setFromAxisAngle(Y_AXIS, motion.angle)
    motion.scrollEuler.set(-0.08, 0.18, 0.04)
    motion.scrollQ.setFromEuler(motion.scrollEuler)
    object.quaternion.copy(motion.base).multiply(motion.scrollQ)
    object.position.set(0, 0, 0)
  }, [motion])

  useFrame((_, delta) => {
    const object = group.current
    if (!object || reducedMotion) return

    const step = Math.min(delta, 0.1)
    motion.time += step
    motion.scrollVelocity *= Math.exp(-2.4 * step)
    motion.dampedX = MathUtils.damp(motion.dampedX, motion.pointerX, 2.6, step)
    motion.dampedY = MathUtils.damp(motion.dampedY, motion.pointerY, 2.6, step)
    motion.dampedScroll = MathUtils.damp(motion.dampedScroll, motion.scroll, 2.1, step)
    motion.dampedSpeed = MathUtils.damp(motion.dampedSpeed, motion.scrollVelocity, 4, step)
    motion.angle += step * (0.2 + motion.dampedSpeed * 2.1)

    const bob = Math.sin(motion.time * 0.58)
    motion.base.setFromAxisAngle(Y_AXIS, motion.angle)
    motion.scrollEuler.set(
      -0.08 + motion.dampedScroll * 0.9,
      0.18 + motion.dampedScroll * 1.05,
      0.04 + motion.dampedScroll * -0.4
    )
    motion.scrollQ.setFromEuler(motion.scrollEuler)
    motion.floatEuler.set(bob * 0.035, 0, Math.sin(motion.time * 0.41) * 0.02)
    motion.floatQ.setFromEuler(motion.floatEuler)
    motion.mouseEuler.set(
      motion.dampedY * -0.12,
      motion.dampedX * 0.16,
      motion.dampedX * -0.035
    )
    motion.mouse.setFromEuler(motion.mouseEuler)

    object.quaternion
      .copy(motion.base)
      .multiply(motion.scrollQ)
      .multiply(motion.floatQ)
      .multiply(motion.mouse)
    object.position.y = bob * 0.05
    object.position.x = Math.sin(motion.time * 0.37) * 0.016

    if (shadow.current) {
      shadow.current.scale.setScalar(1 - bob * 0.08)
    }
  })

  return (
    <>
      <group ref={group} scale={0.84}>
        <mesh geometry={geometries.peel} material={materials.peel} dispose={null} />
        <mesh
          geometry={geometries.stem}
          material={materials.stem}
          position={[0.05, 0.88, 0.06]}
          rotation={[0.5, 0.25, 0.4]}
          dispose={null}
        />
        <mesh
          geometry={geometries.leaf}
          material={materials.leaf}
          position={[0.2, 1.05, 0.1]}
          rotation={[0.35, 0.15, -0.85]}
          dispose={null}
        />
      </group>
      <mesh
        ref={shadow}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -1.02, 0]}
        geometry={geometries.shadow}
        material={materials.shadow}
        dispose={null}
      />
      <spotLight
        position={[2.4, 3.8, 3.2]}
        angle={0.46}
        penumbra={0.85}
        intensity={32}
        decay={2}
        color="#fff6ee"
      />
      <spotLight
        position={[-3.2, 1.5, 2.4]}
        angle={0.7}
        penumbra={1}
        intensity={10}
        decay={2}
        color="#d5e4ff"
      />
      <directionalLight position={[-0.8, 2.1, -3.4]} intensity={1.25} color="#fff1dc" />
      <hemisphereLight color="#fff4e8" groundColor="#3a2a22" intensity={0.18} />
    </>
  )
}

export default function OrangeSculpture({ scrollRef }) {
  const rootRef = useRef(null)
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const mobile = useMediaQuery('(max-width: 768px)')
  const [inView, setInView] = useState(true)
  const [pageVisible, setPageVisible] = useState(true)
  const [warming, setWarming] = useState(true)
  const playing = warming || (!reducedMotion && inView && pageVisible)

  useEffect(() => {
    let frames = 0
    let frameId = 0
    const step = () => {
      frames += 1
      if (frames < 12) frameId = requestAnimationFrame(step)
      else setWarming(false)
    }
    frameId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frameId)
  }, [])

  useEffect(() => {
    const element = rootRef.current
    if (!element) return undefined

    const observer = new IntersectionObserver(([entry]) => {
      setInView(entry.isIntersecting)
    }, { rootMargin: '80px', threshold: 0 })
    observer.observe(element)

    const onVisibility = () => setPageVisible(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return (
    <div ref={rootRef} className="orange-sculpture">
      <Canvas
        dpr={mobile ? 1 : [1, 1.5]}
        frameloop={playing ? 'always' : 'never'}
        camera={{ position: [0, 0.16, 5.15], fov: 28, near: 0.1, far: 20 }}
        gl={{
          alpha: true,
          antialias: true,
          stencil: false,
          powerPreference: mobile ? 'low-power' : 'default',
        }}
        performance={{ min: 0.6 }}
        style={{ pointerEvents: 'none' }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0)
          gl.toneMappingExposure = 1.06
        }}
      >
        <StudioLights mobile={mobile} />
        <OrangeModel
          reducedMotion={reducedMotion}
          mobile={mobile}
          scrollRef={scrollRef}
          rootRef={rootRef}
        />
      </Canvas>
    </div>
  )
}
