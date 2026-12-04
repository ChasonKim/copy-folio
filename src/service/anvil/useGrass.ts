import { useTexture } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import {
    Fn,
    TWO_PI,
    float,
    instanceIndex,
    instancedBufferAttribute,
    mul,
    positionGeometry,
    range,
    rotate,
    texture,
    time,
    vec3,
    vertexIndex,
} from 'three/tsl'
import {
    BufferGeometry,
    DoubleSide,
    Float32BufferAttribute,
    InstancedBufferAttribute,
    Material,
    Mesh,
    RepeatWrapping,
    Sphere,
    Vector3,
} from 'three/webgpu'
import { FolioDefaultMaterial } from '../folioLighting/folioDefaultMaterial'
import {
    FLOOR_SIZE,
    SHORE_WATER_RATIO,
    WATER_DEPTH,
    buildTerrainBaseColor,
    getEffectiveWaterFactor,
} from './terrainConfig'

/**
 * 草地（Folio-2025 光影版，复刻 Grass.js 第 129-136 行）：
 * - 法线固定朝上 vec3(0, 1, 0)，使草尖亮度与地面完全一致、融为一体
 * - 草根通过 shadowNode = (1 - tip) * 0.45 自动压暗出立体层次，并随昼夜切换阴影色
 */
export function useGrass() {
    const subdivisions = 120
    const count = subdivisions * subdivisions
    const sizeRatio = FLOOR_SIZE / 10
    const size = FLOOR_SIZE * 0.98
    const halfSize = size / 2
    const cellSize = size / (subdivisions - 1)

    const [terrainDataTexture, simplexNoiseTexture] = useTexture([
        '/static/floor/terrainData.png',
        '/static/simplex-tiling-noise-256x256.png',
    ])

    simplexNoiseTexture.wrapS = RepeatWrapping
    simplexNoiseTexture.wrapT = RepeatWrapping

    const grass = useMemo(() => {
        const instancePositionsArray = new Float32Array(count * 2)
        for (let iX = 0; iX < subdivisions; iX++) {
            for (let iZ = 0; iZ < subdivisions; iZ++) {
                const index = iX * subdivisions + iZ
                instancePositionsArray[index * 2] =
                    iX * cellSize - halfSize + (Math.random() - 0.5) * cellSize
                instancePositionsArray[index * 2 + 1] =
                    iZ * cellSize - halfSize + (Math.random() - 0.5) * cellSize
            }
        }

        const instancePositions = new InstancedBufferAttribute(instancePositionsArray, 2)

        const vertexPositions = new Float32Array([
            0.25, 0, 0,
            -0.25, 0, 0,
            0, 1, 0,
        ])
        const grassGeometry = new BufferGeometry()
        grassGeometry.setAttribute('position', new Float32BufferAttribute(vertexPositions, 3))
        grassGeometry.boundingSphere = new Sphere(
            new Vector3(),
            Math.hypot(halfSize, Math.abs(WATER_DEPTH) + 2 * sizeRatio, halfSize),
        )

        const colorVarying = vec3(0).toVarying()
        const tipVarying = float(0).toVarying()

        // Folio 草根 AO：草尖 tip=1 不压暗，草根 tip=0 压暗 0.45，与地面草坪底色压暗完美咬合
        const grassMaterial = new FolioDefaultMaterial({
            colorNode: colorVarying,
            worldNormalNode: vec3(0, 1, 0),
            shadowNode: tipVarying.oneMinus().mul(0.45),
            side: DoubleSide,
            hasCoreShadows: false,
            hasDropShadows: true,
            hasLightBounce: false,
        })

        grassMaterial.positionNode = Fn(() => {
            const tip = vertexIndex.toFloat().step(2)
            tipVarying.assign(tip)

            const newPosition = positionGeometry.toVar()
            const instancePosition = instancedBufferAttribute<'vec2'>(instancePositions)

            const terrainUv = instancePosition.div(FLOOR_SIZE).add(0.5)
            terrainUv.y.assign(terrainUv.y.oneMinus())
            const terrainData = texture(terrainDataTexture, terrainUv)
            const waterFactor = getEffectiveWaterFactor(terrainData.b)

            const angle = range(float(0), TWO_PI)
            newPosition.xz.assign(rotate(newPosition.xz, angle))

            const grassMask = terrainData.g
                .mul(terrainData.r.oneMinus())
                .mul(waterFactor.step(SHORE_WATER_RATIO).oneMinus())
            const terrainScale = grassMask.remapClamp(0, 0.25)

            const bladeBaseScale = 0.4 * sizeRatio
            const scale = mul(range(0.7, 1), bladeBaseScale, terrainScale)

            newPosition.mulAssign(scale)
            newPosition.xz.addAssign(instancePosition)
            newPosition.y.addAssign(waterFactor.mul(WATER_DEPTH))

            const wind = texture(
                simplexNoiseTexture,
                terrainUv.mul(0.4).add(time.mul(0.08)),
            ).r

            const wiggleTime = time.add(instanceIndex).mul(7)
            const wiggle = mul(wind, terrainScale, tip, wiggleTime.sin(), 0.06 * sizeRatio)
            newPosition.x.addAssign(wiggle)

            const bend = mul(
                terrainScale,
                wind.remap(0, 1, -0.1 * sizeRatio, 0.1 * sizeRatio),
                tip,
            )
            newPosition.x.addAssign(bend)

            colorVarying.assign(buildTerrainBaseColor(terrainData))

            const visible = scale.step(0.05 * sizeRatio)
            newPosition.mulAssign(visible)
            return newPosition
        })()

        const grassMesh = new Mesh(grassGeometry, grassMaterial)
        grassMesh.count = count
        grassMesh.castShadow = true
        grassMesh.receiveShadow = true

        return grassMesh
    }, [terrainDataTexture, simplexNoiseTexture, cellSize, count, halfSize, sizeRatio])

    useEffect(() => {
        return () => {
            grass.geometry.dispose()
            ;(grass.material as Material).dispose()
        }
    }, [grass])

    return grass
}
