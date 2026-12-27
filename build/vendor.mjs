import { build } from 'esbuild'
import { copyFileSync } from 'node:fs'
const dir='src/lantern/vendor/'
for (const [name,source] of Object.entries({
  services:'export * from "./build/services.js"',
  core:'export {createEngine} from "./node_modules/nexusengine/src/engine.js"; export {defineDomainServiceKit} from "./node_modules/nexusengine/src/domain-service-kit.js"; export {defineResource} from "./node_modules/nexusengine/src/ecs.js"',
  view:'export {WebGLRenderer,Scene,PerspectiveCamera,Vector3,Vector2,Matrix4,Color,Fog,Group,BoxGeometry,SphereGeometry,CylinderGeometry,IcosahedronGeometry,PlaneGeometry,BufferGeometry,Float32BufferAttribute,Mesh,Points,PointsMaterial,MeshStandardMaterial,MeshLambertMaterial,MeshBasicMaterial,ShaderMaterial,DoubleSide,BackSide,HemisphereLight,DirectionalLight,PCFShadowMap,InstancedMesh,Quaternion,Euler,Raycaster,Plane,AdditiveBlending,CanvasTexture,DataTexture,RepeatWrapping,LinearMipmapLinearFilter,LinearFilter,WebGLRenderTarget,DepthTexture,OrthographicCamera,SpriteMaterial,Sprite,SRGBColorSpace} from "three";export {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js"'
})){
  await build({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,external:["node:*"],minify:true,format:'esm',target:'es2022',outfile:dir+name+'.js',legalComments:'inline'})
}
for(const [pkg,name] of [['nexusengine','NexusEngine'],['three','Three'],['@fontsource-variable/nunito','Nunito'],['@fontsource-variable/fraunces','Fraunces']])
  copyFileSync('node_modules/'+pkg+'/LICENSE',dir+name+'-LICENSE.txt')
for(const f of ['fraunces','nunito']) copyFileSync('node_modules/@fontsource-variable/'+f+'/files/'+f+'-latin-wght-normal.woff2','src/lantern/media/'+f+'.woff2')
// Evaluate reusable base forms offline. Keep mesh editing code out of the browser.
import {writeFileSync} from 'node:fs'
import {createAuthoringPrimitive} from '../node_modules/nexusengine/src/core-domains/authoring/mesh/primitives.js'
import {evaluateAuthoringMesh} from '../node_modules/nexusengine/src/core-domains/authoring/mesh/evaluate.js'
const forms={}
for(const [id,spec] of Object.entries({
  box:{type:'box',size:1},petal:{type:'sphere',radius:1,segments:5,rings:3},
  oval:{type:'sphere',radius:1,segments:10,rings:7},spar:{type:'cylinder',radius:1,height:1,segments:7}
})){
  const {positions,normals}=evaluateAuthoringMesh(createAuthoringPrimitive(spec),{smooth:spec.type==='sphere',sharpAngle:2.25})
  forms[id]={positions,normals}
}
writeFileSync(dir+'forms.js','// Evaluated by NexusEngine authoring. See build/vendor.mjs.\nexport const forms='+JSON.stringify(forms,(_,v)=>typeof v==='number'?+v.toFixed(6):v)+'\n')
