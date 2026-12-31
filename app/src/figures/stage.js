// Draws the puppets on a WebGL canvas laid over the 1280x800 screen.
import{D,IDLE,INFO,walkLayers,warp}from'./rig.js';
import{dress}from'./wardrobe.js';
const breathe=()=>new Promise(r=>setTimeout(r,0));
// The picture in this skin's clothes; the picture itself when nothing changes or it cannot be read.
function dressed(name,im,clothes){if(!clothes)return im;
  try{const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);
    const d=x.getImageData(0,0,c.width,c.height);return dress(name,d.data,c.width,c.height,clothes)?d:im}catch(e){console.error(e);return im}}
export function Stage(cv,parts,clothes){let gone=false;
  const gl=cv.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:true});
  if(!gl)throw new Error('no WebGL');
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o};
  const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,'attribute vec2 p,u;varying vec2 v;void main(){v=u;gl_Position=vec4(p.x/640.-1.,1.-p.y/400.,0.,1.);}'));
  gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,'precision mediump float;uniform sampler2D t;uniform float o,d;varying vec2 v;void main(){vec4 c=texture2D(t,v);gl_FragColor=vec4(c.rgb*d,c.a)*o;}'));
  gl.linkProgram(pr);gl.useProgram(pr);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const uo=gl.getUniformLocation(pr,'o'),ud=gl.getUniformLocation(pr,'d'),lp=gl.getAttribLocation(pr,'p'),lu=gl.getAttribLocation(pr,'u');gl.enableVertexAttribArray(lp);gl.enableVertexAttribArray(lu);
  const P={},pb=gl.createBuffer();
  const ready=Promise.all(Object.entries(parts).map(async([n,q])=>{const im=new Image();im.src=q.src;await im.decode();if(clothes)await breathe();if(gone)return;const pic=dressed(n,im,clothes);
    const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,pic);
    for(const[a,b]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);
    const nx=Math.ceil(q.w/36),ny=Math.ceil(q.h/36),uv=[],rest=[],ix=[];
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){uv.push(i/nx,j/ny);rest.push(q.x+q.w*i/nx,q.y+q.h*j/ny);if(i<nx&&j<ny){const k=j*(nx+1)+i;ix.push(k,k+1,k+nx+1,k+1,k+nx+2,k+nx+1)}}
    const ub=gl.createBuffer(),ib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,ub);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(uv),gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW);
    P[n]={t,ub,ib,rest,n:ix.length,pos:new Float32Array(rest.length)}}));
  function layer(n,ops,o,d,m){const q=P[n];for(let i=0;i<q.rest.length;i+=2){const[x,y]=warp(q.rest[i],q.rest[i+1],ops),u=(x-m.ax)*m.sx,v=(y-m.ay)*m.sy;q.pos[i]=m.x+u*m.c-v*m.s;q.pos[i+1]=m.y+u*m.s+v*m.c}
    gl.bindTexture(gl.TEXTURE_2D,q.t);gl.uniform1f(uo,o);gl.uniform1f(ud,d);gl.bindBuffer(gl.ARRAY_BUFFER,pb);gl.bufferData(gl.ARRAY_BUFFER,q.pos,gl.DYNAMIC_DRAW);gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,q.ub);gl.vertexAttribPointer(lu,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,q.ib);gl.drawElements(gl.TRIANGLES,q.n,gl.UNSIGNED_SHORT,0)}
  function pose(a,name,alpha,t){const who=a.who,I=INFO[who+'_'+name],z=(a.h/1467)*I[0],r=(a.r||0)*D;
    const m={x:a.x,y:a.y,ax:I[1],ay:I[2],sx:z*a.face*(a.sx||1),sy:z*(a.sy||1),c:Math.cos(r),s:Math.sin(r)};
    if(name==='walk')for(const[n,ops,d]of walkLayers(who,a.phase))layer(n,ops,alpha,d*(a.lit||1),m);
    else layer(who+'_'+name,IDLE[who+'_'+name](t+(who==='her'?1.3:0),a.k),alpha,a.lit||1,m)}
  return{ready,free(){gone=true;gl.getExtension('WEBGL_lose_context')?.loseContext()},clear(){gl.viewport(0,0,cv.width,cv.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)},
    draw(a,t){if(a.o<=0)return;const f=a.fade===undefined?1:a.fade; // new pose appears over the old one, then the old one goes
      if(f<1&&a.prev){pose({...a,face:a.pf||a.face,y:a.y+(a.pdy||0)},a.prev,a.o*Math.min(1,2-2*f),t);pose(a,a.pose,a.o*Math.min(1,2*f),t)}else pose(a,a.pose,a.o,t)}}}
