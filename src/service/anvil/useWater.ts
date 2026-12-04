import { useEffect, useMemo } from 'react'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three/webgpu'
import {
    Fn,
    If,
    add,
    cameraFar,
    cameraNear,
    linearDepth,
    texture,
    time,
    uv,
    vec3,
    viewportLinearDepth,
    viewportSharedTexture,
} from 'three/tsl'
import { hashBlur } from 'three/examples/jsm/tsl/display/hashBlur.js'

/** 水面高度（Y）：略低于地形最高点，地势高的地方会露出水面形成“岛屿” */
export const WATER_LEVEL = 0.65

/**
 * 水：一块半透明平面，不自己上色，而是“透过它看水下的画面”：
 * 1. backdropNode：取出水面后面（水下）已经画好的画面，按水深做模糊 + 吸收变色
 * 2. backdropAlphaNode：用噪声做岸边的白色波浪边，并在陆地处丢弃像素
 *
 * @returns 水面 Mesh
 */
export function useWater(): THREE.Mesh {
    const [terrainDataTexture, simplexNoiseTexture] = useTexture([
        '/static/floor-data.png',
        '/static/simplex-tiling-noise-256x256.png',
    ])
    simplexNoiseTexture.wrapS = THREE.RepeatWrapping
    simplexNoiseTexture.wrapT = THREE.RepeatWrapping

    const water = useMemo(() => {
        const geometry = new THREE.PlaneGeometry(10, 10)

        const material = new THREE.MeshStandardNodeMaterial({ transparent: true })

        // 水下画面：模糊 + 吸收
        material.backdropNode = Fn(() => {
            // 水深：水面后面的物体深度 - 水面自己的深度（线性深度 0~1，乘以远近平面差还原成世界单位）
            const waterDepth = viewportLinearDepth
                .sub(linearDepth())
                .mul(cameraFar.sub(cameraNear))
                .max(0)
            // 后面什么都没有（天空）时深度会非常大，直接当作 1 处理
            If(waterDepth.greaterThan(20), () => {
                waterDepth.assign(1)
            })

            // 越深越模糊
            const blurAmount = waterDepth.mul(0.02)
            const newColor = hashBlur(viewportSharedTexture(), blurAmount, { repeats: 25 })

            // 吸收：红光最先被水吸收，蓝绿最后，所以越深越偏蓝绿
            const absorption = vec3(0.45, 0.07, 0.01)
            const transmittance = absorption.negate().mul(waterDepth).mul(7).exp()
            newColor.mulAssign(transmittance)

            return newColor
        })()

        // 水的“不透明度”：决定哪里显示水下画面、哪里显示水面本身的白色浪花
        material.backdropAlphaNode = Fn(() => {
            // 地形高度（R 通道）。texture() 不传 uv 就用水平面自己的 uv，刚好和地形图对齐
            const terrainElevation = texture(terrainDataTexture).r

            // 岸边波浪：两层噪声往相反方向缓慢移动，叠加后取平均
            const wavesPattern1 = texture(simplexNoiseTexture, uv().mul(2).add(time.mul(-0.02))).g
            const wavesPattern2 = texture(simplexNoiseTexture, uv().mul(2).add(time.mul(0.03))).b
            const wavesPattern = add(wavesPattern1, wavesPattern2).mul(0.5)

            // 越靠近陆地，landProximity 越大，波浪图案超过它的地方才是“水”
            const landProximity = terrainElevation.remap(0, 0.65)
            const shore = wavesPattern.step(landProximity)

            // 地形比水面还高的地方（陆地）：整个像素丢掉，不画水
            terrainElevation.greaterThan(0.68).discard()

            return shore
        })()

        const mesh = new THREE.Mesh(geometry, material)
        mesh.position.y = WATER_LEVEL
        mesh.rotation.x = -Math.PI / 2
        mesh.receiveShadow = true
        return mesh
    }, [terrainDataTexture, simplexNoiseTexture])

    // 自己创建的资源，卸载时手动释放（纹理是缓存共享的，不释放）
    useEffect(() => {
        return () => {
            water.geometry.dispose()
            ;(water.material as THREE.Material).dispose()
        }
    }, [water])

    return water
}
