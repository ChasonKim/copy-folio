import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three/webgpu'
import { FLOOR_SIZE } from '../../service/anvil/terrainConfig'
import {
  folioBackgroundNode,
  folioCycleState,
  updateFolioDayCycle,
} from '../../service/folioLighting/folioLighting'

/**
 * Folio-2025 光影与昼夜循环组件（完全替代原有的 SkyMesh 与 AmbientLight）：
 * - 背景采用 Fog.js 的径向双色渐变（folioBackgroundNode）
 * - 唯一一盏白色 DirectionalLight 只负责生成高精度阴影贴图（颜色与阴影由 FolioDefaultMaterial 接管）
 * - 每帧驱动 DayCycles（白天 -> 黄昏 -> 夜晚 -> 黎明）与太阳球面轨迹旋转
 */
export default function StylizedLighting() {
  const lightRef = useRef<THREE.DirectionalLight>(null)
  const scene = useThree((s) => s.scene)
  const gl = useThree((s) => s.gl)

  const shadowExtent = Math.max(10, FLOOR_SIZE * 0.75)
  const sunDistance = Math.max(15, FLOOR_SIZE * 1.5)

  useEffect(() => {
    const webgpuScene = scene as unknown as THREE.Scene & { backgroundNode: THREE.Node | null }
    const prevBgNode = webgpuScene.backgroundNode
    const prevToneMapping = gl.toneMapping

    // Folio 原版不使用 ACES 压暗，直接输出鲜明的手绘色板与径向天空渐变
    webgpuScene.backgroundNode = folioBackgroundNode
    gl.toneMapping = THREE.NoToneMapping

    // 初始化首帧太阳位置与 Uniform
    const initialSunPos = updateFolioDayCycle(folioCycleState.progress, sunDistance)
    if (lightRef.current) {
      lightRef.current.position.copy(initialSunPos)
    }

    return () => {
      webgpuScene.backgroundNode = prevBgNode
      gl.toneMapping = prevToneMapping
    }
  }, [scene, gl, sunDistance])

  useFrame((_, delta) => {
    if (folioCycleState.autoPlay) {
      folioCycleState.progress =
        (folioCycleState.progress + delta / folioCycleState.durationSeconds) % 1
      folioCycleState.listeners.forEach((fn) =>
        fn(folioCycleState.progress, folioCycleState.autoPlay),
      )
    }

    const sunPos = updateFolioDayCycle(folioCycleState.progress, sunDistance)
    if (lightRef.current) {
      lightRef.current.position.copy(sunPos)
    }
  })

  return (
    <directionalLight
      ref={lightRef}
      color={0xffffff}
      intensity={5}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-camera-top={shadowExtent}
      shadow-camera-right={shadowExtent}
      shadow-camera-bottom={-shadowExtent}
      shadow-camera-left={-shadowExtent}
      shadow-camera-near={1}
      shadow-camera-far={sunDistance * 2.5}
      shadow-bias={-0.001}
      shadow-normalBias={0.1}
      shadow-radius={3}
    />
  )
}
