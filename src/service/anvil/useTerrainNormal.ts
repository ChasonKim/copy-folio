import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three/webgpu'
import { Fn, float, instanceIndex, texture, textureStore, uvec2, vec2, vec3, vec4 } from 'three/tsl'
import { WATER_CHANNEL_START } from './terrainConfig'

export function useTerrainNormal(
    terrainDataTexture: THREE.Texture,
    resolution = 128,
): THREE.StorageTexture {
    const gl = useThree((state) => state.gl) as unknown as THREE.WebGPURenderer

    const normalTexture = useMemo(
        () => new THREE.StorageTexture(resolution, resolution),
        [resolution],
    )

    useEffect(() => {
        const computeNormal = Fn(() => {
            const indexUV = uvec2(
                instanceIndex.mod(resolution),
                instanceIndex.div(resolution),
            )
            const textureUV = indexUV.toVec2().div(resolution)

            const texelSize = float(1).div(resolution)
            const sampleElevation = (offset: ReturnType<typeof vec2>) =>
                texture(terrainDataTexture, textureUV.add(offset))
                    .b.remapClamp(WATER_CHANNEL_START, 1.0)
                    .negate()

            const xPos = sampleElevation(vec2(texelSize, 0))
            const xNeg = sampleElevation(vec2(texelSize.negate(), 0))
            const yPos = sampleElevation(vec2(0, texelSize))
            const yNeg = sampleElevation(vec2(0, texelSize.negate()))

            const normal = vec3(xNeg.sub(xPos), yNeg.sub(yPos), 1.0).normalize()

            textureStore(normalTexture, indexUV, vec4(normal.remap(-1, 1), 1)).toWriteOnly()
        })().compute(resolution * resolution)

        gl.compute(computeNormal)
    }, [gl, terrainDataTexture, normalTexture, resolution])

    useEffect(() => () => normalTexture.dispose(), [normalTexture])

    return normalTexture
}
