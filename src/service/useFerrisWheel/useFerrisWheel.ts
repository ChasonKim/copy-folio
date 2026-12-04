import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { DoubleSide, Object3D, type Group, type InstancedMesh } from 'three'
import { GONDOLA_COUNT, WEEL_SPEED, WHEEL_CENTER, MOUNT_RADIUS } from '../../components/config'
import { GlassNodeMaterial } from '../glassNodeMaterial/glassNodeMaterial'
import { instanceSceneMaterialOverride, materialOverride } from '../gltfUtils/gltfUtils'
import { useGltfModel } from '../useGltfModel/useGltfModel'

/**
 * 摩天轮业务逻辑：
 * - 加载座舱模型，合并几何并把玻璃替换为 TSL 玻璃材质
 * - 每帧旋转轮盘，并更新 12 个座舱的实例矩阵
 *
 * @returns pivotRef 轮盘旋转枢轴；instanceMeshRef 座舱实例网格；geometry/materials 座舱合并结果
 */
export function useFerrisWheel() {
  const angle = useRef(0)
  const pivotRef = useRef<Group>(null)
  const instanceMeshRef = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])

  const gondolaScene = useGltfModel('/geometry/gondola.glb')

  const merged = useMemo(() => {
    const { geometry, materials, boundingBox } = instanceSceneMaterialOverride(gondolaScene, [
      materialOverride({
        name: 'Glass Sides',
        material: GlassNodeMaterial,
        params: {
          color: 0xf0f8ff,
          metalness: 0,
          roughness: 0.05,
          transmission: 1, // 光完全穿透
          ior: 1.45, // 玻璃折射率
          thickness: 0.3, // 折射厚度
          transparent: true,
          side: DoubleSide, // 玻璃两侧都渲染
        },
      }),
    ])
    return { geometry, materials, mountY: boundingBox.max.y }
  }, [gondolaScene])

  useFrame((_, delta) => {
    angle.current += delta * WEEL_SPEED
    if (pivotRef.current) pivotRef.current.rotation.z = angle.current

    const instanceMesh = instanceMeshRef.current
    if (!instanceMesh) return
    for (let i = 0; i < GONDOLA_COUNT; i++) {
      const gondolaAngle = (i / GONDOLA_COUNT) * Math.PI * 2 + angle.current
      dummy.position.set(
        WHEEL_CENTER.x + MOUNT_RADIUS * Math.cos(gondolaAngle),
        WHEEL_CENTER.y + MOUNT_RADIUS * Math.sin(gondolaAngle) - merged.mountY,
        WHEEL_CENTER.z,
      )
      dummy.rotation.set(0, 0, 0)
      dummy.updateMatrix()
      instanceMesh.setMatrixAt(i, dummy.matrix)
    }
    instanceMesh.instanceMatrix.needsUpdate = true
  })

  return { pivotRef, instanceMeshRef, geometry: merged.geometry, materials: merged.materials }
}
