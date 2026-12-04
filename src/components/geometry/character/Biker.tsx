import { useBiker, BIKER_POSITION } from '../../../service/useBiker/useBiker'

export { BIKER_POSITION }

export default function Biker() {
  const { groupRef, scene } = useBiker()

  return (
    <group ref={groupRef} position={BIKER_POSITION} rotation={[0, Math.PI, 0]} scale={1}>
      <primitive object={scene} />
    </group>
  )
}
