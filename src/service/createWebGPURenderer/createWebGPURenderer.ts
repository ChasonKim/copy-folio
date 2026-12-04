import type { WebGLRenderer } from 'three'
import { WebGPURenderer, type WebGPURendererParameters } from 'three/webgpu'

/**
 * R3F Canvas 的 gl 工厂：创建并初始化 WebGPU 渲染器。
 * R3F 的 gl 类型签名是 WebGLRenderer，这里仅做类型断言，运行时实际是 WebGPURenderer。
 * 必须先 `await renderer.init()`，否则 KTX2 等能力探测会出错。
 */
export async function createWebGPURenderer(
  props: Record<string, unknown>,
): Promise<WebGLRenderer> {
  // R3F 传入的 powerPreference 可能是 WebGL 专用的 'default'，WebGPU 不接受，需剔除
  const { powerPreference, ...rest } = props as { powerPreference?: string } & WebGPURendererParameters
  const renderer = new WebGPURenderer({
    ...rest,
    ...(powerPreference === 'low-power' || powerPreference === 'high-performance'
      ? { powerPreference }
      : {}),
  })
  await renderer.init()
  return renderer as unknown as WebGLRenderer
}
