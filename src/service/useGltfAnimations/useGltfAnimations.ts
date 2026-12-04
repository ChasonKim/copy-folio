import { useThree, useLoader } from '@react-three/fiber'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { WebGPURenderer } from 'three/webgpu'
import { gltfExtend } from '../useGltfModel/useGltfModel'

/**
 * 加载带动画的模型，返回原始 GLTF 结果（scene + animations）。
 * 不做 clone —— SkinnedMesh 不能直接 clone（骨架引用会错乱）。
 */
export function useGltfAnimations(url: string) {
  const gl = useThree((state) => state.gl) as unknown as WebGPURenderer
  return useLoader(GLTFLoader, url, gltfExtend(gl))
}
