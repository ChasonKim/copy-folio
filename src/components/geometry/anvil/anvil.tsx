import type { ThreeElements } from '@react-three/fiber'
import { useAnvil , ANVIL_POSITION } from '../../../service/anvil/useAnvil'


export { ANVIL_POSITION }
/**
 * 铁砧模型组件（静态 GLB：无动画、无骨骼）。
 * 模型根节点由 useAnvil 提供，这里只负责挂载到 R3F 场景树。
 */
export default function Anvil(props: ThreeElements['group']) {
  const anvilScene = useAnvil()

  return (
    // dispose={null}：克隆体与原缓存共享 geometry / material，不能让 R3F 在卸载时释放
    <group {...props} position={ANVIL_POSITION} dispose={null}>
      <primitive object={anvilScene} />
    </group>
  )
}
