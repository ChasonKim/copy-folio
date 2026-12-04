import { useTexture } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import { hashBlur } from 'three/examples/jsm/tsl/display/hashBlur.js'
import {
    Fn,
    If,
    add,
    cameraFar,
    cameraNear,
    color,
    float,
    linearDepth,
    min,
    mix,
    positionLocal,
    texture,
    time,
    uv,
    vec2,
    vec3,
    viewportLinearDepth,
    viewportSharedTexture,
} from 'three/tsl'
import * as THREE from 'three/webgpu'
import {
    folioBackgroundNode,
    folioFogStrengthNode,
    folioLightingUniforms,
} from '../folioLighting/folioLighting'
import {
    FLOOR_SIZE,
    SHORE_WATER_RATIO,
    TERRAIN_COLORS,
    WATER_DEPTH,
    WATER_SURFACE_Y,
    getEffectiveWaterFactor,
} from './terrainConfig'

const SUBDIVISIONS = 128

/**
 * 水体（Folio 昼夜光影同步版）：
 * - 水下画面通过 viewportSharedTexture 自动继承河床的白天/黄昏/夜晚光影
 * - 岸边白色浪花随 Folio 主光色与距离雾动态染色（白天暖白、黄昏粉霞、夜晚幽蓝）
 */
export function useWater2() {
    const [terrainDataTexture, simplexNoiseTexture] = useTexture([
        '/static/floor/terrainData.png',
        '/static/simplex-tiling-noise-256x256.png',
    ])
    simplexNoiseTexture.wrapS = THREE.RepeatWrapping
    simplexNoiseTexture.wrapT = THREE.RepeatWrapping

    const water2 = useMemo(() => {
        const halfSize = FLOOR_SIZE * 0.5
        const waterGeometry = new THREE.PlaneGeometry(FLOOR_SIZE, FLOOR_SIZE, SUBDIVISIONS, SUBDIVISIONS)
        waterGeometry.rotateX(-Math.PI * 0.5)

        const waterMaterial = new THREE.MeshBasicNodeMaterial({
            transparent: true,
        })

        const waterUvVarying = vec2(0).toVarying()
        const isInteriorVarying = float(1).toVarying()

        // 1. 顶点变形：顶面保持水平，外框一圈下折封住海底切面
        waterMaterial.positionNode = Fn(() => {
            const newPosition = positionLocal.toVar()

            const borderDist = min(
                min(uv().x, uv().x.oneMinus()),
                min(uv().y, uv().y.oneMinus()),
            )
            const isInterior = borderDist.step(0.004)
            isInteriorVarying.assign(isInterior)

            const expandRatio = SUBDIVISIONS / (SUBDIVISIONS - 2)
            const clampedXZ = newPosition.xz.mul(expandRatio).clamp(-halfSize, halfSize)
            newPosition.x.assign(clampedXZ.x)
            newPosition.z.assign(clampedXZ.y)

            const alignedUv = vec2(
                clampedXZ.x.div(FLOOR_SIZE).add(0.5),
                clampedXZ.y.div(FLOOR_SIZE).add(0.5).oneMinus(),
            )
            waterUvVarying.assign(alignedUv)

            const terrainData = texture(terrainDataTexture, alignedUv)
            const waterFactor = getEffectiveWaterFactor(terrainData.b)
            const floorY = waterFactor.mul(WATER_DEPTH).min(WATER_SURFACE_Y)

            newPosition.y.assign(mix(floorY, float(WATER_SURFACE_Y), isInterior))
            return newPosition
        })()

        // 2. 岸边浪花本体颜色：乘上昼夜光色并融合距离雾，夜晚不会刺眼发白
        waterMaterial.colorNode = Fn(() => {
            const litFoam = color('#ffffff')
                .mul(folioLightingUniforms.lightColor.mul(folioLightingUniforms.lightIntensity))
                .clamp(0, 1.15)
            return mix(litFoam, folioBackgroundNode, folioFogStrengthNode)
        })()

        // 3. 水下折射模糊与侧面天空封底（同样乘上昼夜光色）
        waterMaterial.backdropNode = Fn(() => {
            const rawDepth = viewportLinearDepth
                .sub(linearDepth())
                .mul(cameraFar.sub(cameraNear))
                .max(0)

            const hitSky = rawDepth.greaterThan(20)
            const waterDepth = rawDepth.toVar()
            If(hitSky, () => {
                waterDepth.assign(1.2)
            })

            const blurAmount = waterDepth.mul(0.015)
            const newColor = hashBlur(viewportSharedTexture(), blurAmount, { repeats: 25 }).toVar()

            const absorption = vec3(0.14, 0.025, 0.005)
            const transmittance = absorption.negate().mul(waterDepth).mul(1.8).exp()
            newColor.mulAssign(transmittance)

            If(hitSky, () => {
                const litDeepSea = color(TERRAIN_COLORS.deep).mul(
                    folioLightingUniforms.lightColor.mul(folioLightingUniforms.lightIntensity),
                )
                const foggedDeepSea = mix(litDeepSea, folioBackgroundNode, folioFogStrengthNode)
                newColor.assign(mix(newColor, foggedDeepSea, 0.9))
            })

            return newColor
        })()

        // 4. 岸边白浪与陆地挖空
        waterMaterial.backdropAlphaNode = Fn(() => {
            const terrainData = texture(terrainDataTexture, waterUvVarying)
            const waterFactor = getEffectiveWaterFactor(terrainData.b)

            waterFactor.lessThan(SHORE_WATER_RATIO).discard()

            const wavesPattern1 = texture(
                simplexNoiseTexture,
                waterUvVarying.mul(2).add(time.mul(-0.02)),
            ).g
            const wavesPattern2 = texture(
                simplexNoiseTexture,
                waterUvVarying.mul(2).add(time.mul(0.03)),
            ).b
            const wavesPattern = add(wavesPattern1, wavesPattern2).mul(0.5)

            const landProximity = waterFactor
                .remapClamp(SHORE_WATER_RATIO, SHORE_WATER_RATIO + 0.21)
                .oneMinus()
            const topShore = wavesPattern.step(landProximity)

            return mix(float(1), topShore, isInteriorVarying.step(0.99))
        })()

        const waterMesh = new THREE.Mesh(waterGeometry, waterMaterial)
        waterMesh.receiveShadow = true

        return waterMesh
    }, [terrainDataTexture, simplexNoiseTexture])

    useEffect(() => {
        return () => {
            water2.geometry.dispose()
            ;(water2.material as THREE.Material).dispose()
        }
    }, [water2])

    return water2
}
