import { Suspense, useMemo, type ReactNode } from 'react'
import type { ThreeElements } from '@react-three/fiber'
import { useGltfModel } from '../../service/useGltfModel/useGltfModel'
import { changeMaterial, type MaterialClass, type MaterialOverride } from '../../service/gltfUtils/gltfUtils'

type GroupProps = ThreeElements['group']

export interface GLTFModelProps extends GroupProps {
  /** 模型文件路径，如 /geometry/Axie.glb（放在 public 目录下） */
  url: string
  /** 材质替换：按材质名匹配，每条规则必须显式指定目标材质类 */
  overrides?: MaterialOverride<MaterialClass>[]
  /** 模型加载中时显示的内容 */
  fallback?: ReactNode
}

function GLTFModelInner({ url, overrides, ...rest }: Omit<GLTFModelProps, 'fallback'>) {
  const scene = useGltfModel(url)
  const instance = useMemo(() => {
    if (overrides?.length) changeMaterial(scene, overrides)
    return scene
  }, [scene, overrides])

  return (
    <group dispose={null} {...rest}>
      <primitive object={instance} />
    </group>
  )
}

/** 通用 GLB 模型加载组件：Draco 几何 + 内嵌 KTX2 贴图开箱即用 */
export default function GLTFModel(props: GLTFModelProps) {
  return (
    <Suspense fallback={props.fallback ?? null}>
      <GLTFModelInner {...props} />
    </Suspense>
  )
}
