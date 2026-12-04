import { useEffect, useRef } from 'react'
import { useAnimations } from '@react-three/drei'
import type { Group } from 'three'
import { useGltfAnimations } from '../useGltfAnimations/useGltfAnimations'
import { useOcclusionFade } from '../useOcclusionFade/useOcclusionFade'

/** 人物站立位置（城市里一块路面的世界坐标，地面高度 y≈-42） */
export const BIKER_POSITION: [number, number, number] = [-75.82, -42, -146.96]

/**
 * 人物业务逻辑：加载模型、播放行走动画、让相机与人物之间的遮挡物淡出。
 * @returns groupRef 人物根节点；scene 人物模型
 */
export function useBiker() {
  const groupRef = useRef<Group>(null)
  const { scene, animations } = useGltfAnimations('/geometry/character/biker-walk.glb')
  const { actions, names } = useAnimations(animations, groupRef)

  useOcclusionFade(groupRef)

  useEffect(() => {
    const walk = actions['Armature|mixamo.com|Layer0'] ?? actions[names[0]]
    walk?.reset().play()
    return () => {
      walk?.stop()
    }
  }, [actions, names])

  return { groupRef, scene }
}
