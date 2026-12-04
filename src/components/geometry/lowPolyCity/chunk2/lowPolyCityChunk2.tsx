import { useGltfModel } from '../../../../service/useGltfModel/useGltfModel'

export default function LowPolyCityChunk2() {
  const chunk = useGltfModel('/geometry/lowPolyCity/chunk2.glb')
  return <primitive object={chunk} />
}
