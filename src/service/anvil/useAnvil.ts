import { useEffect, useMemo } from 'react'
import { color, texture } from 'three/tsl'
import type { Material, Mesh, MeshStandardMaterial, Object3D } from 'three/webgpu'
import { FolioDefaultMaterial } from '../folioLighting/folioDefaultMaterial'
import { useGltfModel } from '../useGltfModel/useGltfModel'

// 陆地高度为 Y = 0，放在中心偏左石板路位置上
export const ANVIL_POSITION: [number, number, number] = [-1.6, 0, 0.2]

/**
 * 铁砧模型：将其原有标准材质替换为 FolioDefaultMaterial，
 * 自动获得与地面一致的紫调阴影、地面暖色反弹光（hasLightBounce）及白天/夜晚光影切换。
 */
export function useAnvil(): Object3D {
    const anvilScene = useGltfModel('/geometry/anvil/anvil.glb')

    const createdMaterials = useMemo(() => {
        const list: Material[] = []
        anvilScene.traverse((child) => {
            const mesh = child as Mesh
            if (!mesh.isMesh) return
            mesh.castShadow = true
            mesh.receiveShadow = true

            const origMat = mesh.material as MeshStandardMaterial
            const fallbackColor = origMat.color ? color(origMat.color) : color(0xffffff)
            const baseColorNode = origMat.map ? texture(origMat.map).rgb : fallbackColor

            const folioMat = new FolioDefaultMaterial({
                colorNode: baseColorNode,
                hasCoreShadows: true,
                hasDropShadows: true,
                hasLightBounce: true,
            })
            mesh.material = folioMat
            list.push(folioMat)
        })
        return list
    }, [anvilScene])

    useEffect(() => {
        return () => {
            createdMaterials.forEach((m) => m.dispose())
        }
    }, [createdMaterials])

    return anvilScene
}
