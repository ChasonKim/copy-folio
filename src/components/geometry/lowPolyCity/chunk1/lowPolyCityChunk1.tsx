import { useGltfModel } from '../../../../service/useGltfModel/useGltfModel'

export default function LowPolyCityChunk1() {
  const chunk = useGltfModel('/geometry/lowPolyCity/chunk1.glb')
  return <primitive object={chunk} />
}
