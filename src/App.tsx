import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { createWebGPURenderer } from './service/createWebGPURenderer/createWebGPURenderer'
import StylizedLighting from './components/utils/stylizedLighting'
import DayCycleControls from './components/utils/dayCycleControls'
import Anvil, { ANVIL_POSITION } from './components/geometry/anvil/anvil'
import Floor from './components/geometry/anvil/floor'

function App() {
  return (
    <>
      <DayCycleControls />
      <Canvas
        gl={createWebGPURenderer}
        shadows
        camera={{
          position: [ANVIL_POSITION[0] + 8, ANVIL_POSITION[1] + 9, ANVIL_POSITION[2] + 10],
          near: 0.1,
        }}
        style={{
          width: '100vw',
          height: 'calc(100vh - 60px)',
          border: '1px solid #333',
        }}
      >
        <StylizedLighting />

        <Suspense fallback={null}>
          <Floor />
          <Anvil />
        </Suspense>
        <OrbitControls
          target={[ANVIL_POSITION[0], ANVIL_POSITION[1] + 1, ANVIL_POSITION[2]]}
          enableDamping
          dampingFactor={0.05}
        />
      </Canvas>
    </>
  )
}

export default App
