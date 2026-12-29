import { build } from 'esbuild'
import {copyFileSync,readFileSync,readdirSync,unlinkSync,existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'

// Monarch's development branch leads its package metadata. Bind the
// runtime and the evaluated factory primitives to one verified checkout.
const revision='c4820cd95900292ed1a704b8fbbc41e8580e0e51'
const engine='node_modules/nexusengine'
const git=(...args)=>execFileSync('git',['-C',engine,...args],{encoding:'utf8'}).trim()
if(git('rev-parse','HEAD')!==revision||git('status','--porcelain','--','src','kits','package.json'))
  throw Error('Use a clean NexusEngine 0.0.9 checkout at '+revision)
const manifest=JSON.parse(readFileSync(engine+'/package.json','utf8'))
const runtime={branch:'0.0.9',revision,packageVersion:manifest.version}

const dir='src/lantern/vendor/'
for (const [name,source] of Object.entries({
  services:'export * from "./build/services.js"',
  core:'export {createEngine} from "./node_modules/nexusengine/src/engine.js"; export {defineDomainServiceKit} from "./node_modules/nexusengine/src/domain-service-kit.js"; export {defineResource} from "./node_modules/nexusengine/src/ecs.js"',
  view:'export {WebGLRenderer,Scene,PerspectiveCamera,Vector3,Vector2,Matrix4,Color,Fog,Group,BoxGeometry,SphereGeometry,CylinderGeometry,IcosahedronGeometry,PlaneGeometry,BufferGeometry,Float32BufferAttribute,Mesh,Points,PointsMaterial,MeshStandardMaterial,MeshLambertMaterial,MeshBasicMaterial,ShaderMaterial,DoubleSide,BackSide,HemisphereLight,DirectionalLight,PCFShadowMap,InstancedMesh,Quaternion,Euler,Raycaster,Plane,AdditiveBlending,CanvasTexture,DataTexture,RepeatWrapping,LinearMipmapLinearFilter,LinearFilter,WebGLRenderTarget,DepthTexture,OrthographicCamera,SpriteMaterial,Sprite,SRGBColorSpace} from "three";export {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js"'
})){
  const core=name==='core'
  // The optional scene loader is a dynamic import in Monarch. Ship all
  // chunks locally, while keeping it off the island's startup path.
  const bundle=await build({
    stdin:{contents:source+(core?'\nexport const monarch='+JSON.stringify(runtime):''),resolveDir:process.cwd()},
    bundle:true,external:['node:*'],minify:true,format:'esm',target:'es2022',legalComments:'inline',
    ...(core?{splitting:true,entryNames:'core',chunkNames:'monarch/[name]-[hash]',outdir:dir,metafile:true}
      :{outfile:dir+name+'.js'})
  })
  if(core&&existsSync(dir+'monarch')){
    for(const file of readdirSync(dir+'monarch')){
      const path=dir+'monarch/'+file
      if(/^[\w-]+-[A-Z0-9]{8}\.js$/.test(file)&&!Object.hasOwn(bundle.metafile.outputs,path))unlinkSync(path)
    }
  }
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
