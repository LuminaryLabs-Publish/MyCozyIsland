import { build } from 'esbuild'
import { copyFileSync } from 'node:fs'
const dir='src/lantern/vendor/'
for (const [name,source] of Object.entries({
  services:'export * from "./build/services.js"',
  core:'export {createEngine} from "./node_modules/nexusengine/src/engine.js"; export {defineDomainServiceKit} from "./node_modules/nexusengine/src/domain-service-kit.js"; export {defineResource} from "./node_modules/nexusengine/src/ecs.js"',
  view:'export {WebGLRenderer,Scene,PerspectiveCamera,Vector3,Vector2,Matrix4,Color,Fog,Group,BoxGeometry,SphereGeometry,CylinderGeometry,IcosahedronGeometry,PlaneGeometry,BufferGeometry,Float32BufferAttribute,Mesh,Points,PointsMaterial,MeshStandardMaterial,MeshLambertMaterial,MeshBasicMaterial,ShaderMaterial,DoubleSide,BackSide,HemisphereLight,DirectionalLight,PCFShadowMap,InstancedMesh,Quaternion,Euler,Raycaster,Plane,AdditiveBlending,CanvasTexture,SpriteMaterial,Sprite,SRGBColorSpace} from "three";export {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js"'
})){
  await build({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,external:["node:*"],minify:true,format:'esm',target:'es2022',outfile:dir+name+'.js',legalComments:'inline'})
}
for(const [pkg,name] of [['nexusengine','NexusEngine'],['three','Three'],['@fontsource-variable/nunito','Nunito'],['@fontsource-variable/fraunces','Fraunces']])
  copyFileSync('node_modules/'+pkg+'/LICENSE',dir+name+'-LICENSE.txt')
for(const f of ['fraunces','nunito']) copyFileSync('node_modules/@fontsource-variable/'+f+'/files/'+f+'-latin-wght-normal.woff2','src/lantern/media/'+f+'.woff2')
