import { useEffect, useMemo } from 'react'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three/webgpu'
import { Fn, color, mix, positionLocal, positionWorld, texture, uv, vec3 } from 'three/tsl'
import { FolioDefaultMaterial } from '../folioLighting/folioDefaultMaterial'
import {
    FLOOR_SIZE,
    TERRAIN_COLORS,
    WATER_DEPTH,
    buildTerrainBaseColor,
    getEffectiveWaterFactor,
} from './terrainConfig'
import { useTerrainNormal } from './useTerrainNormal'

/**
 * 地面（Folio-2025 材质与光影版）：
 * - 采用 FolioDefaultMaterial 实现手绘彩色阴影与四时昼夜变换
 * - 草坪区域自带底层压暗（shadowNode），与草叶根部 AO 自然衔接
 */
export function useFloor(): THREE.Mesh {
    const [terrainDataTexture, slabsTexture, simplexNoiseTexture] = useTexture([
        '/static/floor/terrainData.png',
        '/static/floor/slabs.png',
        '/static/simplex-tiling-noise-256x256.png',
    ])

    slabsTexture.wrapS = THREE.RepeatWrapping
    slabsTexture.wrapT = THREE.RepeatWrapping
    simplexNoiseTexture.wrapS = THREE.RepeatWrapping
    simplexNoiseTexture.wrapT = THREE.RepeatWrapping

    const terrainNormalTexture = useTerrainNormal(terrainDataTexture, 128)

    const floor = useMemo(() => {
        const geometry = new THREE.PlaneGeometry(FLOOR_SIZE, FLOOR_SIZE, 128, 128)
        geometry.rotateX(-Math.PI * 0.5)

        const colorNode = Fn(() => {
            const terrainData = texture(terrainDataTexture, uv())
            const baseColor = buildTerrainBaseColor(terrainData)

            const slabLowColor = color(TERRAIN_COLORS.slabLow)
            const slabHighColor = color(TERRAIN_COLORS.slabHigh)
            const slabsPattern = texture(slabsTexture, positionWorld.xz.mul(0.8)).r
            const slabColor = mix(slabLowColor, slabHighColor, slabsPattern)

            const slabNoise = texture(simplexNoiseTexture, positionWorld.xz.mul(0.2)).r
            const slabMask = terrainData.r.mul(slabNoise.remapClamp(0.1, 0.9, 0.55, 1.0))

            return mix(baseColor, slabColor, slabMask)
        })()

        const worldNormalNode = Fn(() => {
            const n = texture(terrainNormalTexture, uv()).rgb.remap(0, 1, -1, 1)
            return vec3(n.x, n.z, n.y.negate()).normalize()
        })()

        // 复刻 folio-2025 Floor.js 第 73 行：在草坪区域给地面加一层柔和压暗，和草根 AO 无缝衔接
        const grassGroundShadow = Fn(() => {
            const terrainData = texture(terrainDataTexture, uv())
            return terrainData.g.mul(terrainData.r.oneMinus()).mul(0.45)
        })()

        const material = new FolioDefaultMaterial({
            colorNode,
            worldNormalNode,
            shadowNode: grassGroundShadow,
            side: THREE.DoubleSide,
            hasLightBounce: false,
        })

        material.positionNode = Fn(() => {
            const terrainData = texture(terrainDataTexture, uv())
            const waterFactor = getEffectiveWaterFactor(terrainData.b)
            const newPosition = positionLocal.toVar()
            newPosition.y.addAssign(waterFactor.mul(WATER_DEPTH))
            return newPosition
        })()

        const mesh = new THREE.Mesh(geometry, material)
        mesh.receiveShadow = true
        return mesh
    }, [terrainDataTexture, slabsTexture, simplexNoiseTexture, terrainNormalTexture])

    useEffect(() => {
        return () => {
            floor.geometry.dispose()
            ;(floor.material as THREE.Material).dispose()
        }
    }, [floor])

    return floor
}
