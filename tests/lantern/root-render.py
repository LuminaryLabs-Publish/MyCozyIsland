"""Compare real vertex shader output to the CPU arc at each detail level."""
import os
from playwright.sync_api import sync_playwright
from playcheck import launch

with sync_playwright() as p:
    browser = launch(p)
    page = browser.new_page()
    url = os.getenv('ISLAND_URL', 'http://127.0.0.1:8044/').rstrip('/') + '/root-probe'
    page.route(url, lambda route: route.fulfill(content_type='text/html', body='<link rel="icon" href="data:,">'))
    page.goto(url)
    result = page.evaluate(r"""async () => {
      const T=await import('./src/lantern/vendor/view.js')
      const {createGame}=await import('./src/lantern/game.js')
      const {atelier}=await import('./src/lantern/models.js')
      const {library}=await import('./src/lantern/geometry.js')
      const {section,displace}=await import('./src/lantern/roots.js')
      const read=async name=>(await fetch('./src/lantern/factories/'+name+'.nexus')).text()
      const {engine}=await createGame(await read('Atoll'),{models:atelier})
      const {assets,mesh,geometryFor}=await library(engine,await read('Model'))
      const gl=document.createElement('canvas').getContext('webgl2')
      // Feed the actual material hook a minimal scene. Capture the bend
      // before wind, projection and pixel shading can mask a misplaced root.
      const shader={uniforms:{},fragmentShader:'',vertexShader:`
        in vec3 position,normal;
        uniform mat4 modelMatrix,instanceMatrix;
        out vec3 moved,surface;
        void main(){
          vec3 objectNormal=normal;
          #include <defaultnormal_vertex>
          moved=position+rootDelta;
          surface=objectNormal;
          gl_Position=vec4(moved,1.);
        }`}
      mesh('palm').material.onBeforeCompile(shader)
      const program=gl.createProgram()
      function attach(type,source){
        const stage=gl.createShader(type)
        gl.shaderSource(stage,'#version 300 es\nprecision highp float;\n'+source)
        gl.compileShader(stage)
        if(!gl.getShaderParameter(stage,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(stage))
        gl.attachShader(program,stage)
      }
      attach(gl.VERTEX_SHADER,'#define USE_INSTANCING\n#define attribute in\n#define varying out\n'+
        shader.vertexShader.replace('#include <defaultnormal_vertex>',''))
      attach(gl.FRAGMENT_SHADER,'out vec4 color;void main(){color=vec4(1.);}')
      gl.transformFeedbackVaryings(program,['moved','surface'],gl.INTERLEAVED_ATTRIBS)
      gl.linkProgram(program)
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
      gl.useProgram(program)
      gl.enable(gl.RASTERIZER_DISCARD)
      const location=name=>gl.getUniformLocation(program,name)
      const x=.25,z=-.38,cos=Math.sqrt(1-x*x-z*z),base=new T.Vector3(2,0,4)
      gl.uniform1i(location('bendCount'),1)
      gl.uniform4f(location('bends[0]'),base.x,base.z,x,z)
      gl.uniformMatrix4fv(location('modelMatrix'),false,new T.Matrix4().elements)
      let vertices=0,maxError=0,tiers=0
      const kinds=[]
      for(const [kind,variants] of Object.entries(assets)){
        if(!variants[0].userData.root)continue
        kinds.push(kind)
        const m=mesh(kind)
        if(m.material.defines?.STATIC_SHEET||m.material.defines?.CANOPY)throw Error(kind)
        m.position.copy(base)
        if(kind==='sails'){
          m.position.set(2,4.71,6.13)
          m.rotation.z=1.2
        }else{
          m.rotation.y=.67
          m.scale.setScalar(1.13)
        }
        m.updateMatrix()
        gl.uniformMatrix4fv(location('instanceMatrix'),false,m.matrix.elements)
        for(const g of variants)for(const geo of new Set([g,...[true,'far','miniature'].map(l=>geometryFor(g,l))])){
          const {root,rotor,pivot}=geo.userData,{position}=geo.attributes
          gl.uniform3fv(location('arcs[0]'),root)
          const buffers=[]
          for(const name of ['position','normal','stroke']){
            const loc=gl.getAttribLocation(program,name),buf=gl.createBuffer()
            buffers.push(buf)
            gl.bindBuffer(gl.ARRAY_BUFFER,buf)
            gl.bufferData(gl.ARRAY_BUFFER,geo.attributes[name].array,gl.STREAM_DRAW)
            gl.enableVertexAttribArray(loc)
            gl.vertexAttribPointer(loc,3,gl.FLOAT,false,0,0)
          }
          const data=new Float32Array(position.count*6),out=gl.createBuffer()
          gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,out)
          gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,data.byteLength,gl.STREAM_READ)
          gl.beginTransformFeedback(gl.POINTS)
          gl.drawArrays(gl.POINTS,0,position.count)
          gl.endTransformFeedback()
          gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,data)
          if(gl.getError()!==gl.NO_ERROR||!data.every(Number.isFinite))throw Error(geo.name)
          gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null)
          for(const buf of [...buffers,out])gl.deleteBuffer(buf)
          const at=new T.Vector3(),drawn=at.clone(),ring={}
          for(let i=0;i<position.count;i++){
            at.fromBufferAttribute(position,i)
            const {turn,rise}=section(at.y,root,ring)
            at.applyMatrix4(m.matrix).sub(base)
            if(rotor)displace(at,x,z,cos,at.x,at.y-pivot,at.z)
            else displace(at,x,z,cos,at.x*turn,rise*m.scale.x,at.z*turn)
            drawn.fromArray(data,i*6).applyMatrix4(m.matrix).sub(base)
            const error=at.distanceTo(drawn)
            if(!(error<.00003))throw Error(geo.name+' vertex '+i+' mismatch '+error)
            maxError=Math.max(maxError,error)
          }
          vertices+=position.count
          tiers++
        }
      }
      return {kinds,tiers,vertices,maxError}
    }""")
    assert len(result['kinds']) == 17 and {'coconuts','sails'} <= set(result['kinds'])
    print(result)
    browser.close()
