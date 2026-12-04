import type { ThreeElements } from '@react-three/fiber'
import { useFloor } from '../../../service/anvil/useFloor'
import { useGrass } from '../../../service/anvil/useGrass'
import { useWater2 } from '../../../service/anvil/useWater2'

/**
 * 地面组件：对象由 useFloor 提供，这里只负责挂载到 R3F 场景树。
 */
export default function Floor(props: ThreeElements['group']) {
  const floor = useFloor()
  const grass = useGrass()
  const water = useWater2()
  
  return (
    <group {...props} dispose={null}>
      <primitive object={floor} />
      <primitive object={grass} />
      <primitive object={water} />
    </group>
  )
}
