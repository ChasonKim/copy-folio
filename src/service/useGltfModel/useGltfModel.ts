import { useMemo } from 'react'
import type { Object3D } from 'three'
import type { WebGPURenderer } from 'three/webgpu'
import { useThree, useLoader } from '@react-three/fiber'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'

const dracoLoader = new DRACOLoader()
dracoLoader.setDecoderPath('/draco/')

const ktx2Loader = new KTX2Loader()
ktx2Loader.setTranscoderPath('/basis/')

/** 稳定引用的 loader 扩展函数，避免 useLoader 因 extensions 变化重复加载 */
function extendGLTFLoader(loader: GLTFLoader) {
  loader.setDRACOLoader(dracoLoader)
  loader.setKTX2Loader(ktx2Loader)
}

let ktx2SupportDetected = false

/** 用渲染器探测 KTX2 压缩纹理支持，返回稳定的 loader 扩展回调 */
export function gltfExtend(gl: WebGPURenderer) {
  if (!ktx2SupportDetected) {
    ktx2Loader.detectSupport(gl)
    ktx2SupportDetected = true
  }
  return extendGLTFLoader
}

/** 加载 GLB 并返回独立克隆（three/addons 的 GLTFLoader 材质可被 WebGPU 自动转为节点材质） */
export function useGltfModel(url: string): Object3D {
  const gl = useThree((state) => state.gl) as unknown as WebGPURenderer
  const { scene } = useLoader(GLTFLoader, url, gltfExtend(gl))
  return useMemo(() => scene.clone(true), [scene])
}
