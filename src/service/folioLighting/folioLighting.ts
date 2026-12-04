import * as THREE from 'three/webgpu'
import { mix, rangeFogFactor, uniform, vec2, viewportUV } from 'three/tsl'
import { FLOOR_SIZE } from '../anvil/terrainConfig'

export type DayPresetName = 'day' | 'dusk' | 'night' | 'dawn'

export interface DayCyclePreset {
    lightColor: THREE.Color
    lightIntensity: number
    shadowColor: THREE.Color
    fogColorA: THREE.Color
    fogColorB: THREE.Color
    fogNearRatio: number
    fogFarRatio: number
}

/**
 * 1:1 移植自 folio-2025 DayCycles.js 的四个时段配色预设：
 * - day（白天）：暖粉白阳光 #ffd2c2 + 蓝紫阴影 #6d3fff + 青紫背景渐变
 * - dusk（黄昏）：珊瑚红霞光 #ff8181 + 深紫阴影 #4e009c + 蓝粉晚霞渐变
 * - night（夜晚）：月光深蓝 #3240ff (强度 3.8) + 靛蓝阴影 #2f00db + 夜空深蓝紫渐变
 * - dawn（黎明）：晨曦暖橙 #ffa882 + 玫红紫阴影 #db004f + 粉橙朝霞渐变
 */
export const DAY_CYCLE_PRESETS: Record<DayPresetName, DayCyclePreset> = {
    day: {
        lightColor: new THREE.Color('#ffd2c2'),
        lightIntensity: 1.2,
        shadowColor: new THREE.Color('#6d3fff'),
        fogColorA: new THREE.Color('#00ffff'),
        fogColorB: new THREE.Color('#9b89ff'),
        fogNearRatio: 0.315,
        fogFarRatio: 1.25,
    },
    dusk: {
        lightColor: new THREE.Color('#ff8181'),
        lightIntensity: 1.2,
        shadowColor: new THREE.Color('#4e009c'),
        fogColorA: new THREE.Color('#3e53ff'),
        fogColorB: new THREE.Color('#ff4ce4'),
        fogNearRatio: 0.0,
        fogFarRatio: 1.25,
    },
    night: {
        lightColor: new THREE.Color('#3240ff'),
        lightIntensity: 3.8,
        shadowColor: new THREE.Color('#2f00db'),
        fogColorA: new THREE.Color('#10266f'),
        fogColorB: new THREE.Color('#490a42'),
        fogNearRatio: -0.85,
        fogFarRatio: 1.0,
    },
    dawn: {
        lightColor: new THREE.Color('#ffa882'),
        lightIntensity: 1.2,
        shadowColor: new THREE.Color('#db004f'),
        fogColorA: new THREE.Color('#f885ff'),
        fogColorB: new THREE.Color('#ff7d24'),
        fogNearRatio: 0.3,
        fogFarRatio: 1.25,
    },
}

/** 关键帧时间轴（与 folio-2025 DayCycles.js 第 52-60 行完全一致） */
const KEYFRAMES: { stop: number; preset: DayCyclePreset }[] = [
    { stop: 0.0, preset: DAY_CYCLE_PRESETS.day },
    { stop: 0.15, preset: DAY_CYCLE_PRESETS.day },
    { stop: 0.25, preset: DAY_CYCLE_PRESETS.dusk },
    { stop: 0.35, preset: DAY_CYCLE_PRESETS.night },
    { stop: 0.6, preset: DAY_CYCLE_PRESETS.night },
    { stop: 0.8, preset: DAY_CYCLE_PRESETS.dawn },
    { stop: 0.9, preset: DAY_CYCLE_PRESETS.day },
    { stop: 1.0, preset: DAY_CYCLE_PRESETS.day },
]

/** 各时段代表性进度点（供 UI 按钮一键跳转） */
export const PRESET_PROGRESS: Record<DayPresetName, number> = {
    day: 0.05,
    dusk: 0.25,
    night: 0.48,
    dawn: 0.80,
}

/** 昼夜循环运行状态（供 R3F useFrame 与外部控制面板共享，避免每帧触发 React 重渲染） */
export const folioCycleState = {
    /** 是否开启自动昼夜流转 */
    autoPlay: true,
    /** 一整天循环的秒数（默认 60 秒走完 白天->黄昏->夜晚->黎明，folio 原版为 240 秒） */
    durationSeconds: 60,
    /** 当前昼夜进度 [0, 1) */
    progress: PRESET_PROGRESS.day,
    /** 订阅进度变化（供轻量 UI 滑块同步显示） */
    listeners: new Set<(progress: number, autoPlay: boolean) => void>(),
}

export function setFolioCycleProgress(progress: number, autoPlay = false) {
    folioCycleState.progress = ((progress % 1) + 1) % 1
    folioCycleState.autoPlay = autoPlay
    folioCycleState.listeners.forEach((fn) => fn(folioCycleState.progress, folioCycleState.autoPlay))
}

export function setFolioAutoPlay(autoPlay: boolean) {
    folioCycleState.autoPlay = autoPlay
    folioCycleState.listeners.forEach((fn) => fn(folioCycleState.progress, folioCycleState.autoPlay))
}

/** 全局共享的 TSL 光影与雾 Uniforms（移植自 Ligthing.js 与 Fog.js） */
export const folioLightingUniforms = {
    direction: uniform(new THREE.Vector3(0.5, 0.8, 0.4).normalize()),
    lightColor: uniform(DAY_CYCLE_PRESETS.day.lightColor.clone()),
    lightIntensity: uniform(DAY_CYCLE_PRESETS.day.lightIntensity),
    shadowColor: uniform(DAY_CYCLE_PRESETS.day.shadowColor.clone()),
    coreShadowEdgeLow: uniform(-0.25),
    coreShadowEdgeHigh: uniform(1.0),
    lightBounceEdgeLow: uniform(-1.0),
    lightBounceEdgeHigh: uniform(1.0),
    lightBounceDistance: uniform(1.5),
    lightBounceMultiplier: uniform(0.85),
    bounceColor: uniform(new THREE.Color('#ffa94e')),
    fogColorA: uniform(DAY_CYCLE_PRESETS.day.fogColorA.clone()),
    fogColorB: uniform(DAY_CYCLE_PRESETS.day.fogColorB.clone()),
    fogNear: uniform(18),
    fogFar: uniform(60),
}

/** 移植自 Fog.js 第 16-22 行：屏幕径向渐变背景节点与距离雾强度节点 */
const radialMix = viewportUV.xy.sub(vec2(0, 0)).length().smoothstep(0, 1)
export const folioBackgroundNode = mix(
    folioLightingUniforms.fogColorA,
    folioLightingUniforms.fogColorB,
    radialMix,
)
export const folioFogStrengthNode = rangeFogFactor(
    folioLightingUniforms.fogNear,
    folioLightingUniforms.fogFar,
)

function smoothstepJS(x: number, edge0: number, edge1: number): number {
    if (edge1 <= edge0) return x >= edge1 ? 1 : 0
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
    return t * t * (3 - 2 * t)
}

const _spherical = new THREE.Spherical()

/**
 * 根据 progress ∈ [0, 1) 插值更新所有 TSL 光影/雾 Uniforms，并返回当前太阳位置供阴影平行光使用。
 * 完全还原 Cycles.js + Ligthing.js + Fog.js 的更新公式。
 */
export function updateFolioDayCycle(progress: number, sunRadius: number): THREE.Vector3 {
    const p = ((progress % 1) + 1) % 1

    // 1. 查找前后关键帧并做 smoothstep 插值
    let idxPrev = 0
    for (let i = 0; i < KEYFRAMES.length - 1; i++) {
        if (KEYFRAMES[i].stop <= p) idxPrev = i
    }
    const stepA = KEYFRAMES[idxPrev]
    const stepB = KEYFRAMES[Math.min(idxPrev + 1, KEYFRAMES.length - 1)]
    const mixRatio = smoothstepJS(p, stepA.stop, stepB.stop)

    folioLightingUniforms.lightColor.value.lerpColors(
        stepA.preset.lightColor,
        stepB.preset.lightColor,
        mixRatio,
    )
    folioLightingUniforms.lightIntensity.value = THREE.MathUtils.lerp(
        stepA.preset.lightIntensity,
        stepB.preset.lightIntensity,
        mixRatio,
    )
    folioLightingUniforms.shadowColor.value.lerpColors(
        stepA.preset.shadowColor,
        stepB.preset.shadowColor,
        mixRatio,
    )
    folioLightingUniforms.fogColorA.value.lerpColors(
        stepA.preset.fogColorA,
        stepB.preset.fogColorA,
        mixRatio,
    )
    folioLightingUniforms.fogColorB.value.lerpColors(
        stepA.preset.fogColorB,
        stepB.preset.fogColorB,
        mixRatio,
    )

    // 2. 更新雾的远近裁剪距离（随 FLOOR_SIZE 自适应）
    const nearBase = Math.max(14, FLOOR_SIZE * 1.5)
    const farBase = Math.max(55, FLOOR_SIZE * 5.5)
    const amplitude = farBase - nearBase
    const nearRatio = THREE.MathUtils.lerp(stepA.preset.fogNearRatio, stepB.preset.fogNearRatio, mixRatio)
    const farRatio = THREE.MathUtils.lerp(stepA.preset.fogFarRatio, stepB.preset.fogFarRatio, mixRatio)
    folioLightingUniforms.fogNear.value = nearBase + nearRatio * amplitude
    folioLightingUniforms.fogFar.value = nearBase + farRatio * amplitude

    // 3. 计算太阳球坐标运动轨迹（1:1 复刻 Ligthing.js 第 185-196 行）
    const basePhi = 0.63
    const baseTheta = 0.72
    const phiAmplitude = 0.62
    const thetaAmplitude = 1.25
    const progressOffset = 9 / 16

    const angle = -(p + progressOffset) * Math.PI * 2
    _spherical.radius = sunRadius
    _spherical.theta = baseTheta + Math.sin(angle) * thetaAmplitude
    _spherical.phi = basePhi + Math.cos(angle) * 0.5 * phiAmplitude

    const sunPos = new THREE.Vector3().setFromSpherical(_spherical)
    folioLightingUniforms.direction.value.copy(sunPos).normalize()

    return sunPos
}
