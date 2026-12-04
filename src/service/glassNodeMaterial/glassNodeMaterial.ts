import { Color } from 'three'
import { MeshPhysicalNodeMaterial } from 'three/webgpu'
import { Fn, color, float, mix, normalView, positionViewDirection, pow, saturate, dot } from 'three/tsl'

/**
 * TSL 玻璃材质：在物理材质（透射/折射）基础上，用 TSL 节点叠加菲涅尔边缘染色。
 * - 正对视线时保持清透，掠射角（边缘）逐渐偏向 rimColor。
 * 通过 `materialOverride({ material: GlassNodeMaterial, ... })` 即可使用。
 */
export class GlassNodeMaterial extends MeshPhysicalNodeMaterial {
  constructor(params?: ConstructorParameters<typeof MeshPhysicalNodeMaterial>[0]) {
    super(params)

    const base = color(new Color(0xf0f8ff))
    const rim = color(new Color(0x7fc8ff))

    this.colorNode = Fn(() => {
      // 菲涅尔：法线与视线夹角越大，边缘越强
      const fresnel = pow(float(1).sub(saturate(dot(normalView, positionViewDirection))), 3)
      return mix(base, rim, fresnel.mul(0.6))
    })()
  }
}
