// The couple as mesh puppets: every picture is a small grid, and joints bend the grid smoothly. Pure (tested in
// tests/figures.test.mjs). Coordinates are pixels of the 1024x1536 originals; the pictures come from the family's
// server (figures/pack.js) and are never part of this public repo.
const sm=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
export const D=Math.PI/180;
// bend: rotate what lies beyond joint J in direction dir, blended over band. lim limits it sideways.
const bend=(jx,jy,dx,dy,band,deg,lim)=>({jx,jy,dx,dy,band,a:deg*D,lim});
const shift=(y0,y1,sx,sy,lim)=>({s:1,y0,y1,sx,sy,lim});
export function warp(x,y,ops){const X=x,Y=y;for(const o of ops){let w;
  if(o.s){w=sm((Y-o.y0)/(o.y1-o.y0));if(o.lim)w*=sm((X-o.lim[0])/(o.lim[1]-o.lim[0]));x+=o.sx*w;y+=o.sy*w;continue}
  // weights come from the rest position, so joints never fight each other
  w=sm(((X-o.jx)*o.dx+(Y-o.jy)*o.dy)/o.band+.5);if(o.lim)w*=sm((X-o.lim[0])/(o.lim[1]-o.lim[0]));
  if(!w)continue;const a=o.a*w,c=Math.cos(a),s=Math.sin(a),u=x-o.jx,v=y-o.jy;x=o.jx+u*c-v*s;y=o.jy+u*s+v*c}
  return[x,y]}
export const RIG={
 him:{H:0.300,cx:470,foot:1497,hip:[455,860],knee:[580,1085],ankle:[712,1398],heel:[690,1500],toe:[900,1385],f0:25,p0:27,
  amp:23,near:{j:[368,392],e:[285,600],r:-19},far:{j:[515,400],e:[640,610],r:34},neck:[465,290]},
 her:{H:0.300,cx:500,foot:1480,hip:[505,770],knee:[600,1075],ankle:[735,1425],heel:[700,1480],toe:[890,1440],f0:20,p0:14,
  amp:18,near:{j:[432,420],e:[310,640],r:-26},far:{j:[560,430],e:[660,610],r:33},neck:[540,330]}};
const dirOf=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]);return[(b[0]-a[0])/l,(b[1]-a[1])/l]};
const TAU=Math.PI*2;
// interpolate a cyclic table of [phase 0..1, value]
const cyc=(tab,p)=>{p=((p%1)+1)%1;for(let i=0;i<tab.length;i++){const a=tab[i],b=tab[(i+1)%tab.length],e=b[0]+(i+1===tab.length?1:0),q=p<a[0]?p+1:p;if(q>=a[0]&&q<=e){const t=(q-a[0])/(e-a[0]);return a[1]+(b[1]-a[1])*(.5-.5*Math.cos(Math.PI*t))}}return tab[0][1]};
const KNEE=[[0,3],[.13,11],[.38,3],[.52,24],[.70,56],[.92,2]], PITCH=[[0,20],[.10,0],[.38,0],[.56,-38],[.70,-34],[.88,16]];
export function legOps(R,ph){ // ph 0 = heel strike in front
  const hip=-((R.amp*Math.cos(ph*TAU)+ (R.f0>22?2:1))-R.f0), k=cyc(KNEE,ph), an=-(cyc(PITCH,ph)-R.p0)-hip-k;
  const s=dirOf(R.knee,R.ankle),t=dirOf(R.hip,R.knee);
  return[bend(...R.ankle,.55,.83,60,an),bend(...R.knee,...s,150,k),bend(...R.hip,...t,170,hip)]}
function footLow(R,ops){let m=-1e9;for(const p of[R.heel,R.toe,[(R.heel[0]+R.toe[0])/2,(R.heel[1]+R.toe[1])/2]])m=Math.max(m,warp(...p,ops)[1]);return m}
for(const R of Object.values(RIG)){const f=p=>warp(...R.ankle,legOps(R,p))[0];R.L=(f(.06)-f(.46))/.40} // distance of one full cycle, so feet do not slide
export function walkLayers(who,ph){const R=RIG[who],n=legOps(R,ph),f=legOps(R,ph+.5),y=R.foot-Math.max(footLow(R,n),footLow(R,f)),c=Math.cos(ph*TAU),
  na=R.near,fa=R.far,swN=-(-(who==='him'?20:17)*c-na.r-2), swF=-((who==='him'?20:17)*c+7-fa.r);
  const all=shift(-1,0,0,y), twist=c*1.1, body=[bend(...R.neck,0,-1,110,-c*1.2-Math.cos(ph*TAU*2)*.7),bend(R.hip[0],R.hip[1]-60,0,-1,500,1.2+Math.cos(ph*TAU*2+.6)*.7)];
  const arm=(A,sw,el)=>[bend(...A.e,...dirOf(A.j,A.e),110,el),bend(...A.j,...dirOf(A.j,A.e),A===fa?45:90,sw),...body.slice(1),all];
  const coat=[bend(440,820,-.35,.94,420,-2+3.2*Math.sin(ph*TAU*2-.7)-c*2)];
  const L=[[who+'_farm',arm(fa,swF,8*(1-c)/2),.86]];
  if(who==='her')L.push(['her_panel',[bend(545,800,-.2,.98,300,-4*Math.sin(ph*TAU*2)+c*4),all],.72]);
  L.push([who+'_leg',[...f,shift(-1,0,who==='him'?10:8,0),all],.70],[who+'_leg',[...n,all],1]);
  L.push([who+'_torso',who==='her'?[...coat,...body,all]:[...body,all],1],[who+'_arm',arm(na,swN,-(4+14*(1-c)/2)),1]);return L}
// still pictures with life in them. t seconds, k = extra control 0..1
export const IDLE={
 him_stand:t=>[bend(490,250,0,-1,90,2.2*Math.sin(t*.9)),shift(900,300,0,-5*Math.sin(t*1.7)),bend(490,1480,0,-1,1500,.7*Math.sin(t*.8))],
 her_stand:t=>[bend(530,300,0,-1,150,2.6*Math.sin(t*.8+1)),shift(900,300,0,-5*Math.sin(t*1.6)),bend(480,1480,0,-1,1500,.8*Math.sin(t*.7))],
 him_lean:t=>[bend(500,240,0,-1,90,2.4*Math.sin(t*.8)),shift(1000,250,0,-5*Math.sin(t*1.6))],
 her_lean:t=>[bend(560,300,0,-1,150,2.6*Math.sin(t*.75)),shift(1000,250,0,-5*Math.sin(t*1.5))],
 her_point:(t,k)=>[bend(560,400,1,0,130,3*Math.sin(t*5)*(k||0)+1.5*Math.sin(t*1.2)),bend(420,290,0,-1,150,2.5*Math.sin(t*.9)),shift(900,300,0,-4*Math.sin(t*1.6))],
 her_caught:t=>[bend(320,480,-.3,-.95,110,5*Math.sin(t*4.2),[410,340]),bend(700,480,.3,-.95,110,-5*Math.sin(t*4.2),[620,690]),bend(540,310,0,-1,150,3*Math.sin(t*2.1)),shift(1000,300,0,-6*Math.sin(t*4.2))],
 him_point:(t,k)=>[bend(560,360,1,0,130,3*Math.sin(t*5)*(k||0)+1.5*Math.sin(t*1.2)),bend(385,245,0,-1,90,2.2*Math.sin(t*.9)),shift(900,300,0,-4*Math.sin(t*1.7))],
 him_caught:t=>[bend(300,470,-.3,-.95,110,5*Math.sin(t*4),[350,290]),bend(710,470,.3,-.95,110,-5*Math.sin(t*4),[650,710]),bend(490,255,0,-1,90,3*Math.sin(t*2.1)),shift(1000,300,0,-6*Math.sin(t*4))],
 him_push:(t,k)=>[bend(300,1390,0,-1,1700,-3+7*(k||0)),bend(560,340,0,-1,100,2-5*(k||0))],
 her_push:(t,k)=>[bend(300,1430,0,-1,1700,-3+7*(k||0)),bend(560,340,0,-1,140,2-5*(k||0))],
 him_sit:(t,k)=>{const s=1+1.2*(k||0);return[bend(340,900,0,1,150,9*s*Math.sin(t*2.6),[500,430]),bend(680,880,-.1,1,150,-9*s*Math.sin(t*2.6),[450,520]),bend(480,300,0,-1,100,3*Math.sin(t*1.1)),bend(480,890,0,-1,700,1.5*Math.sin(t*1.3)),shift(850,300,0,-5*Math.sin(t*1.7))]},
 her_sit:(t,k)=>{const s=1+1.2*(k||0);return[bend(650,900,0,1,200,8*s*Math.sin(t*2.3+1)-4,[440,540]),bend(300,960,0,1,300,3*Math.sin(t*2.3),[440,380]),bend(420,340,0,-1,160,3*Math.sin(t*1.0+1)),bend(420,930,0,-1,700,1.4*Math.sin(t*1.2)),shift(850,300,0,-5*Math.sin(t*1.6))]}};
// scale and anchor (point that sits on x,y) per picture
export const INFO={him_stand:[1,505,1497],her_stand:[.93,478,1503],him_lean:[1,455,1500],him_point:[1,385,1495],him_caught:[1,470,1497],her_lean:[.93,480,1500],her_point:[.93,360,1500],her_caught:[.93,500,1512],
 him_push:[1.0,480,1390],her_push:[.95,480,1433],him_sit:[.97,480,905],her_sit:[.86,440,960],him_walk:[1,465,1497],her_walk:[.95,490,1480]};
export const PARTS=[...['leg','arm','farm','torso'].map((p)=>'him_'+p),...['leg','panel','arm','farm','torso'].map((p)=>'her_'+p),...Object.keys(IDLE)];
