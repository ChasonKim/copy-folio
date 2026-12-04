import * as THREE from 'three/webgpu'
import { color, mix } from 'three/tsl'

/** 地面尺寸（世界单位）：地面、草地、水面、阴影范围统一引用该常量 */
export const FLOOR_SIZE = 10

/** terrainData.png 蓝通道（B）宽模糊羽化起点：0 ~ 0.45 视为平坦陆地，0.45 ~ 1.0 为有效水坑 */
export const WATER_CHANNEL_START = 0.45

/** 水坑最大下沉深度（负值表示向下凹陷） */
export const WATER_DEPTH = -1.0

/** 水面在斜坡上的相对水位比例（0 = 岸顶，1 = 最深水底） */
export const SHORE_WATER_RATIO = 0.15

/** 水面实际世界 Y 高度：与 WATER_DEPTH 自动联动，确保水面与岸线严丝合缝 */
export const WATER_SURFACE_Y = WATER_DEPTH * SHORE_WATER_RATIO

/** folio-2025 原版地形配色常量 */
export const TERRAIN_COLORS = {
    sand: '#ffa94e',      // 陆地/沙滩暖黄色
    shallow: '#5bc2b9',   // 浅水薄荷青
    deep: '#13375f',      // 深海蓝
    grass: '#7ca82b',     // 绿通道 G：草坪绿（原版秋黄绿可改为 #b8b62e）
    slabLow: '#a87762',   // 红通道 R：石板砖暗部色
    slabHigh: '#ffcf8b',  // 红通道 R：石板砖亮部色
} as const

/** 将 terrainData.b 通道转换为 [0, 1] 的有效水深因子 */
export function getEffectiveWaterFactor(bChannel: THREE.Node<'float'>) {
    return bChannel.remapClamp(WATER_CHANNEL_START, 1.0)
}

/**
 * 复刻 folio-2025 Terrain.js 的基础地面着色逻辑（水深三段渐变 + 草地混合），
 * 供地面、草叶及物体底面反弹光共同复用。
 */
export function buildTerrainBaseColor(terrainData: {
    r: THREE.Node<'float'>
    g: THREE.Node<'float'>
    b: THREE.Node<'float'>
}) {
    const sandColor = color(TERRAIN_COLORS.sand)
    const shallowColor = color(TERRAIN_COLORS.shallow)
    const deepColor = color(TERRAIN_COLORS.deep)
    const grassColor = color(TERRAIN_COLORS.grass)

    const waterFactor = getEffectiveWaterFactor(terrainData.b)

    const waterStep1 = mix(sandColor, shallowColor, waterFactor.remapClamp(0.05, 0.35))
    const waterAndSand = mix(waterStep1, deepColor, waterFactor.remapClamp(0.35, 0.9))
    const grassMask = terrainData.g.mul(terrainData.r.oneMinus())
    return mix(waterAndSand, grassColor, grassMask)
}
