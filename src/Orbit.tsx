import { useEffect, useRef } from 'react'
import * as T from 'three'
import gsap from 'gsap'

export default function Orbit({
  step,
  choice,
  confirmed,
  home,
}: {
  step: number
  choice?: number
  confirmed: boolean
  home: boolean
}) {
  const host = useRef<HTMLDivElement>(null)
  const pose = useRef({ step, choice: 0, fold: 0 })
  useEffect(() => {
    const p = pose.current
    const to = {
      step,
      choice: choice === undefined ? 0 : choice - 1.6,
      fold: confirmed ? 1 : 0,
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches)
      Object.assign(p, to)
    else
      gsap.to(p, { ...to, duration: 0.72, ease: 'power3.out', overwrite: true })
    return () => {
      gsap.killTweensOf(p)
    }
  }, [step, choice, confirmed])
  useEffect(() => {
    const node = host.current!
    let renderer: T.WebGLRenderer
    try {
      renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
    } catch {
      return
    }
    node.append(renderer.domElement)
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera(-3, 3, 3, -3, 0.1, 50)
    camera.position.z = 12
    const group = new T.Group()
    scene.add(group, new T.HemisphereLight(0xffffff, 0x6463ff, 1.8))
    const light = new T.DirectionalLight(0xffffff, 3.3)
    light.position.set(-4, 7, 3)
    scene.add(light)
    const shape = new T.Shape()
    const r = 1.48,
      b = 0.19
    shape.moveTo(-r + b, -r)
    shape.lineTo(r - b, -r)
    shape.quadraticCurveTo(r, -r, r, -r + b)
    shape.lineTo(r, r - b)
    shape.quadraticCurveTo(r, r, r - b, r)
    shape.lineTo(-r + b, r)
    shape.quadraticCurveTo(-r, r, -r, r - b)
    shape.lineTo(-r, -r + b)
    shape.quadraticCurveTo(-r, -r, -r + b, -r)
    const geo = new T.ExtrudeGeometry(shape, {
      depth: 0.023,
      bevelSegments: 3,
      bevelThickness: 0.013,
      bevelSize: 0.014,
      curveSegments: 8,
    })
    geo.rotateX(-Math.PI / 2)
    const sheets = Array.from({ length: 42 }, (_, i) => {
      const mat = new T.MeshStandardMaterial({
        color: new T.Color('#1421ae').lerp(new T.Color('#3456ff'), i / 41),
        roughness: 0.36,
        metalness: 0.18,
      })
      const mesh = new T.Mesh(geo, mat)
      group.add(mesh)
      return mesh
    })
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    let x = 0,
      y = 0,
      px = 0,
      py = 0
    const move = (e: PointerEvent) => {
      x = e.clientX / innerWidth - 0.5
      y = e.clientY / innerHeight - 0.5
    }
    const resize = new ResizeObserver(() => {
      const w = node.clientWidth,
        h = node.clientHeight
      if (!w || !h) return
      renderer.setPixelRatio(Math.min(2, devicePixelRatio))
      renderer.setSize(w, h)
      const size = 2.83
      camera.right = size * Math.max(w / h, 1)
      camera.left = -camera.right
      camera.top = size * Math.max(h / w, 1)
      camera.bottom = -camera.top
      camera.updateProjectionMatrix()
      if (reduced) draw(0)
    })
    resize.observe(node)
    window.addEventListener('pointermove', move)
    const draw = (time: number) => {
      const p = pose.current,
        t = reduced ? 0 : time / 1000
      const scroll = home && !reduced ? Math.min(1, scrollY / innerHeight) : 0
      if (home && innerWidth <= 760)
        node.style.setProperty('--shrink', String(1 - scroll * 0.38))
      px += (x - px) * 0.055
      py += (y - py) * 0.055
      group.rotation.set(
        0.48 + scroll * 0.7 + (reduced ? 0 : py * 0.25) + p.fold * 0.19,
        0.28 + p.step * 0.62 + scroll * 2 + (reduced ? 0 : px * 0.4) + t * 0.06,
        -0.22 + scroll * 0.6 + p.choice * 0.11,
      )
      group.position.y = 0.08 * Math.sin(t * 1.3)
      sheets.forEach((m, i) => {
        const f = i / 41 - 0.5
        m.position.y = f * (2.45 + scroll * 0.75 - p.fold * 0.6)
        m.rotation.y =
          f *
          (1.85 +
            Math.sin(t * 0.85) * 0.45 -
            scroll * 1.7 +
            p.choice * 0.45 +
            p.fold * 2)
      })
      renderer.render(scene, camera)
    }
    if (reduced) {
      renderer.setSize(node.clientWidth, node.clientHeight)
      draw(0)
    } else renderer.setAnimationLoop(draw)
    return () => {
      renderer.setAnimationLoop(null)
      window.removeEventListener('pointermove', move)
      resize.disconnect()
      geo.dispose()
      sheets.forEach((m) => m.material.dispose())
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [home])
  return <div className="art" ref={host} aria-hidden="true" />
}
