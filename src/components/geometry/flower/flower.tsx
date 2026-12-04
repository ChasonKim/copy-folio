import { useGLTF } from "@react-three/drei";
import { useEffect } from "react";
import * as THREE from 'three'

export default function Flower() {
    const {scene} = useGLTF('geometry/flower/flower_test.glb')

    useEffect(() => {
    let total = 0;
    let groups = 0;

    scene.traverse((object) => {
      if (object instanceof THREE.InstancedMesh) {
        groups++;
        total += object.count;

        console.log("实例化成功:", object.name);
        console.log("实例数量:", object.count);
      }
    });

    console.log("实例组数量:", groups);
    console.log("实例总数:", total);

    if (groups === 0) {
      console.warn("未检测到 InstancedMesh，请检查 GLB 导出设置");
    }
  }, [scene]);

    return (   <primitive object={scene} /> )
     
}

useGLTF.preload("/models/flower.glb");