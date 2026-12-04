import type { BufferGeometry, Box3, Material, MaterialParameters, Object3D, Mesh } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type MaterialClass = new (params?: MaterialParameters) => Material

export interface MaterialOverride<overrideMaterial extends MaterialClass = MaterialClass> {
  name: string
  material: overrideMaterial
  params: ConstructorParameters<overrideMaterial>[0]
}

export interface InstanceScene {
  /** 合并后的单个几何体；多材质时内部保留 useGroups 分组 */
  geometry: BufferGeometry
  /** 与几何体分组一一对应的材质数组，顺序与分组 materialIndex 一致 */
  materials: Material[]
  /** 合并后几何体的包围盒 */
  boundingBox: Box3
}

/** 声明一条材质替换规则（仅用于获得类型推导） */
export function materialOverride<overrideMaterial extends MaterialClass>(override: {
  name: string
  material: overrideMaterial
  params: ConstructorParameters<overrideMaterial>[0]
}): MaterialOverride<overrideMaterial> {
  return override
}

function overrideMaterial(
  overrideProps: MaterialOverride<MaterialClass>[],
  materialName: string,
  materialCache: Map<string, Material>,
): Material | undefined {
  const key = materialName.trim().toLowerCase()
  const overrideProp = overrideProps.find((item) => item.name.trim().toLowerCase() === key)
  if (!overrideProp) return undefined
  let cache = materialCache.get(key)
  if (!cache) {
    cache = new overrideProp.material(overrideProp.params)
    cache.name = materialName ?? ''
    materialCache.set(key, cache)
  }
  return cache
}

/** 按材质名替换场景中 Mesh 的材质（同名规则共享同一材质实例） */
export function changeMaterial(
  geometry: Object3D,
  overrideProps: MaterialOverride<MaterialClass>[],
): Object3D {
  if (!overrideProps.length) return geometry
  const materialCache = new Map<string, Material>()
  geometry.traverse((child) => {
    if (!(child as Mesh).isMesh) return
    const mesh = child as Mesh
    const meshMaterial = mesh.material as Material
    if (!meshMaterial) return
    const replacement = overrideMaterial(overrideProps, meshMaterial.name, materialCache)
    if (replacement) mesh.material = replacement
  })
  return geometry
}

/** 把场景内所有 Mesh 合并成一个几何体（保留材质分组），用于 InstancedMesh */
export function instanceSceneGeometry(geometryScene: Object3D): InstanceScene {
  const geometries: BufferGeometry[] = []
  const materials: Material[] = []

  geometryScene.updateMatrixWorld(true)
  geometryScene.traverse((child) => {
    if (!(child as Mesh).isMesh) return
    const mesh = child as Mesh
    materials.push(mesh.material as Material)
    geometries.push(mesh.geometry.clone())
  })

  const geometry = mergeGeometries(geometries, true)
  // 只释放我们自己的克隆，绝不能 dispose mesh.geometry 原对象（那是加载缓存）
  geometries.forEach((g) => g.dispose())

  if (!geometry) {
    throw new Error('Failed to merge geometries, please check if the geometries are valid.')
  }
  geometry.computeBoundingBox()

  return { geometry, materials, boundingBox: geometry.boundingBox! }
}

export function instanceMeshOverrideToMaterials(
  materials: Material[],
  overrideProps: MaterialOverride<MaterialClass>[],
): Material[] {
  if (!overrideProps.length) return materials
  const cache = new Map<string, Material>()
  return materials.map((material) => overrideMaterial(overrideProps, material.name, cache) ?? material)
}

export function instanceSceneMaterialOverride(
  geometryScene: Object3D,
  overrideProps: MaterialOverride<MaterialClass>[],
): InstanceScene {
  const instanceScene = instanceSceneGeometry(geometryScene)
  return {
    ...instanceScene,
    materials: instanceMeshOverrideToMaterials(instanceScene.materials, overrideProps),
  }
}
