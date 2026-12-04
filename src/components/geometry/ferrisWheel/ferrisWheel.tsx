import { WHEEL_CENTER, GONDOLA_COUNT } from '../../config'
import GLTFModel from '../../utils/GLTFModel'
import { useFerrisWheel } from '../../../service/useFerrisWheel/useFerrisWheel'

export default function FerrisWheel() {
  const { pivotRef, instanceMeshRef, geometry, materials } = useFerrisWheel()

  return (
    <>
      <group ref={pivotRef} position={[WHEEL_CENTER.x, WHEEL_CENTER.y, WHEEL_CENTER.z]}>
        <group position={[-WHEEL_CENTER.x, -WHEEL_CENTER.y, -WHEEL_CENTER.z]}>
          <GLTFModel url="/geometry/mainWheel.glb" />
        </group>
      </group>
      <instancedMesh
        ref={instanceMeshRef}
        args={[geometry, materials, GONDOLA_COUNT]}
        dispose={null}
        // InstancedMesh 的包围球只按基础几何体算，而实例分布在半径 24 的圆周上，
        // 不关视锥剔除的话相机稍偏就会整体消失
        frustumCulled={false}
      />
      <GLTFModel url="/geometry/Axie_ktx2.glb" />
      <GLTFModel url="/geometry/Leg_ktx2.glb" />
    </>
  )
}
