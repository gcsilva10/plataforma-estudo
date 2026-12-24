import { useEffect, useRef } from 'react'
import * as THREE from 'three'

export default function Orbit() {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!host.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const node = host.current
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, 1, .1, 100)
    camera.position.z = 8
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    node.appendChild(renderer.domElement)
    const group = new THREE.Group()
    scene.add(group)
    const material = new THREE.MeshBasicMaterial({ color: 0xb5e7cc, transparent: true, opacity: .73, side: THREE.DoubleSide })
    const dim = new THREE.MeshBasicMaterial({ color: 0x4d8c83, transparent: true, opacity: .25, side: THREE.DoubleSide })
    ;[[2.05, .016, 0, .3], [1.64, .011, .74, -.45], [1.22, .014, -.64, .3]].forEach(([radius, tube, x, y], i) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 5, 180), i === 1 ? dim : material)
      ring.rotation.x = x
      ring.rotation.y = y
      group.add(ring)
    })
    const points = new Float32Array(150 * 3)
    for (let i = 0; i < 150; i++) {
      const a = i * 2.39996
      const r = Math.sqrt(i / 150) * 2.3
      points[i * 3] = Math.cos(a) * r
      points[i * 3 + 1] = Math.sin(a) * r
      points[i * 3 + 2] = (Math.sin(i * 19.7) + Math.cos(i * 4.3)) * .2
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(points, 3))
    group.add(new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xc7f4db, size: .034, transparent: true, opacity: .7 })))
    const resize = () => { const { width, height } = node.getBoundingClientRect(); camera.aspect = width / height; camera.updateProjectionMatrix(); renderer.setSize(width, height) }
    resize()
    const observer = new ResizeObserver(resize); observer.observe(node)
    let frame = 0
    const tick = () => { group.rotation.z += .0008; group.rotation.y += .00055; renderer.render(scene, camera); frame = requestAnimationFrame(tick) }
    tick()
    return () => { cancelAnimationFrame(frame); observer.disconnect(); renderer.dispose(); geometry.dispose(); material.dispose(); dim.dispose(); node.removeChild(renderer.domElement) }
  }, [])
  return <div ref={host} className="orbit" aria-hidden="true" />
}
