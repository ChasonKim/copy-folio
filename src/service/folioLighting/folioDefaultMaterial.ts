import * as THREE from 'three/webgpu'
import {
    Fn,
    If,
    color,
    float,
    frontFacing,
    max,
    mix,
    normalWorld,
    positionWorld,
    transformNormalToView,
    vec3,
    vec4,
} from 'three/tsl'
import {
    folioBackgroundNode,
    folioFogStrengthNode,
    folioLightingUniforms,
} from './folioLighting'

export interface FolioDefaultMaterialOptions {
    /** 基础颜色节点（RGB） */
    colorNode?: THREE.Node<'vec3'> | THREE.Node<'color'>
    /** 世界空间法线节点（默认 normalWorld） */
    worldNormalNode?: THREE.Node<'vec3'>
    /** 额外叠加的假阴影/AO 节点（0 ~ 1，例如草根压暗或草坪底色压暗） */
    shadowNode?: THREE.Node<'float'>
    /** 地面反弹光颜色节点（开启 hasLightBounce 时使用） */
    bounceColorNode?: THREE.Node<'vec3'> | THREE.Node<'color'>
    /** 透明度节点 */
    alphaNode?: THREE.Node<'float'>
    alphaTest?: number
    side?: THREE.Side
    transparent?: boolean
    depthWrite?: boolean
    hasCoreShadows?: boolean
    hasDropShadows?: boolean
    hasLightBounce?: boolean
    hasFog?: boolean
}

/**
 * 1:1 移植自 folio-2025 MeshDefaultMaterial.js：
 * - 摒弃标准 PBR 高光与环境光，直接用自定义 outputNode 合成手绘风格光影
 * - 背光面（Core Shadow）与投影（Drop Shadow）不再发黑发灰，而是统一染色为 baseColor * shadowColor（如白天蓝紫色 #6d3fff）
 * - 支持随 DayCycles 自动切换白天、黄昏、夜晚、黎明的光色、阴影色与径向雾
 */
export class FolioDefaultMaterial extends THREE.MeshLambertNodeMaterial {
    constructor(options: FolioDefaultMaterialOptions = {}) {
        super()

        this.side = options.side ?? THREE.FrontSide
        this.transparent = options.transparent ?? false
        this.depthWrite = options.depthWrite ?? true

        const hasCoreShadows = options.hasCoreShadows ?? true
        const hasDropShadows = options.hasDropShadows ?? true
        const hasLightBounce = options.hasLightBounce ?? false
        const hasFog = options.hasFog ?? true
        const alphaTestVal = options.alphaTest ?? 0

        const baseColorInput = vec3(options.colorNode ?? color(0xffffff))
        const worldNormalInput = vec3(options.worldNormalNode ?? normalWorld)
        const extraShadowInput = float(options.shadowNode ?? 0)
        const alphaInput = float(options.alphaNode ?? 1)
        const bounceColorInput = vec3(options.bounceColorNode ?? folioLightingUniforms.bounceColor)

        // 同步视图法线供阴影 normalBias 等管线内部使用
        this.normalNode = transformNormalToView(worldNormalInput)

        // 截取 Three.js 阴影贴图结果到 catchedShadow（1 = 无遮挡受光，0 = 落在阴影中）
        const catchedShadow = float(1).toVar()
        if (hasDropShadows) {
            this.receivedShadowNode = Fn(([shadow]: [THREE.Node<'vec3'>]) => {
                catchedShadow.mulAssign(shadow.r)
                return float(1)
            }) as unknown as () => THREE.Node
        }

        // 自定义手绘风格输出管线
        this.outputNode = Fn(() => {
            const baseColor = baseColorInput.toVar()
            const outputColor = baseColorInput.toVar()

            // 双面材质背面法线翻转
            const reorientedNormal = worldNormalInput.toVar()
            if (this.side === THREE.DoubleSide || this.side === THREE.BackSide) {
                If(frontFacing.not(), () => {
                    reorientedNormal.mulAssign(-1)
                })
            }

            // 1. 地面反弹光（物体朝下的底面自动染上一层地面暖色反光）
            if (hasLightBounce) {
                const bounceOrientation = reorientedNormal
                    .dot(vec3(0, -1, 0))
                    .smoothstep(
                        folioLightingUniforms.lightBounceEdgeLow,
                        folioLightingUniforms.lightBounceEdgeHigh,
                    )
                const bounceDistance = folioLightingUniforms.lightBounceDistance
                    .sub(max(0, positionWorld.y))
                    .div(folioLightingUniforms.lightBounceDistance)
                    .max(0)
                    .pow(2)
                outputColor.assign(
                    mix(
                        outputColor,
                        bounceColorInput,
                        bounceOrientation
                            .mul(bounceDistance)
                            .mul(folioLightingUniforms.lightBounceMultiplier),
                    ),
                )
            }

            // 2. 主光源染色（lightColor * lightIntensity）
            outputColor.mulAssign(
                folioLightingUniforms.lightColor.mul(folioLightingUniforms.lightIntensity),
            )

            // 3. 背光面核心阴影
            const coreShadowMix = hasCoreShadows
                ? reorientedNormal
                      .dot(folioLightingUniforms.direction)
                      .smoothstep(
                          folioLightingUniforms.coreShadowEdgeLow,
                          folioLightingUniforms.coreShadowEdgeHigh,
                      )
                      .oneMinus()
                : float(0)

            // 4. 投影（落影）
            const dropShadowMix = hasDropShadows ? catchedShadow.oneMinus() : float(0)

            // 5. 合并所有阴影并着色为 baseColor * shadowColor
            if (hasCoreShadows || hasDropShadows) {
                const combinedShadowMix = max(
                    max(coreShadowMix, dropShadowMix),
                    extraShadowInput,
                ).clamp(0, 1)

                const tintedShadowColor = baseColor.mul(folioLightingUniforms.shadowColor)
                outputColor.assign(mix(outputColor, tintedShadowColor, combinedShadowMix))
            }

            // 6. 距离雾混合（与径向渐变天空背景无缝衔接）
            if (hasFog) {
                outputColor.assign(mix(outputColor, folioBackgroundNode, folioFogStrengthNode))
            }

            if (alphaTestVal > 0) {
                alphaInput.lessThan(alphaTestVal).discard()
            }

            return vec4(outputColor, alphaInput)
        })()
    }
}
