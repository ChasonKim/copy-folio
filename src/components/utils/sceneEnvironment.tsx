import { useSceneEnvironment } from '../../service/useSceneEnvironment/useSceneEnvironment'

export interface SceneEnvironmentProps {
  intensity?: number
  sigma?: number
}

/** 薄组件：仅调用 hook 挂载环境照明（hook 必须在 Canvas 内部调用） */
export default function SceneEnvironment({ intensity, sigma }: SceneEnvironmentProps) {
  useSceneEnvironment(intensity, sigma)
  return null
}
