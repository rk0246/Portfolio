/* The ink-wash painter behind static/koi/*.webp, taken from the sumi-e mockup.
   Runs in a page opened by bake-koi.mjs, which sets S, W and H first. */
/* ---------- random + noise ---------- */
let seed=1; const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const j=a=>(rnd()-.5)*2*a;
const N=new Float32Array(65536);for(let i=0;i<65536;i++)N[i]=rnd();
function vn(x,y){const xi=Math.floor(x),yi=Math.floor(y);let a=x-xi,b=y-yi;a=a*a*(3-2*a);b=b*b*(3-2*b);
  const X=xi&255,X1=(xi+1)&255,Y=(yi&255)<<8,Y1=((yi+1)&255)<<8;
  const p=N[Y+X],q=N[Y+X1],r=N[Y1+X],s=N[Y1+X1];return p+(q-p)*a+(r-p)*b+(p-q-r+s)*a*b}
const fbm=(x,y)=>vn(x,y)*.55+vn(x*2.1+7,y*2.1+3)*.3+vn(x*4.3+1,y*4.3+9)*.15;
const ss=(a,b,x)=>{x=(x-a)/(b-a);x=x<0?0:x>1?1:x;return x*x*(3-2*x)};
const lerp=(a,b,t)=>a+(b-a)*t;

/* ---------- paper: a fibre tile, used for the sheet and for how ink catches ---------- */
const TS=1024,tile=new Float32Array(TS*TS);
{const c=new OffscreenCanvas(TS,TS),g=c.getContext('2d');g.fillStyle='#808080';g.fillRect(0,0,TS,TS);
 for(let i=0;i<5200;i++){const x=rnd()*TS,y=rnd()*TS,a=j(.9)+(rnd()<.25?1.5:0),l=12+rnd()*60;
  g.strokeStyle=rnd()<.5?'rgba(255,255,255,.2)':'rgba(0,0,0,.17)';g.lineWidth=.8+rnd()*1.6;
  for(const ox of[-TS,0,TS])for(const oy of[-TS,0,TS]){if(x+ox<-90||x+ox>TS+90||y+oy<-90||y+oy>TS+90)continue;
   g.beginPath();g.moveTo(x+ox,y+oy);g.quadraticCurveTo(x+ox+Math.cos(a)*l*.5+6,y+oy+Math.sin(a)*l*.5-5,x+ox+Math.cos(a)*l,y+oy+Math.sin(a)*l);g.stroke()}}
 const d=g.getImageData(0,0,TS,TS).data;
 for(let i=0;i<TS*TS;i++){const x=i%TS,y=i/TS|0;tile[i]=d[i*4]/255*.6+vn(x*.25,y*.25)*.25+vn(x*.5+5,y*.5)*.15}}
const grain=(x,y)=>tile[((y&1023)<<10)+(x&1023)];

/* ---------- pigment layers: optical density, so overlaps multiply like real ink ---------- */
// One pair per image part; part() picks which one the brush is painting into.
const LAYERS={};for(const n of['body','tail','fin','spare'])LAYERS[n]={ink:new Float32Array(W*H),red:new Float32Array(W*H),cover:()=>0};
let ink,red;const part=n=>{ink=LAYERS[n].ink;red=LAYERS[n].red};

/* One brush stroke. pts: page px. w: half width at each point (px). Pixels get
   (s along, t across) coordinates, so bristle streaks follow the hand. */
function stroke(pts,ws,o){
  o={ink:1,end:1,dry:0,dryEnd:0,pw:1.6,rough:2.5,soft:1.6,pool:.25,side:0,streak:.35,lay:ink,...o};
  const P=[],m=pts.length-1;let len=0;
  const cr=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
  const n=Math.max(8,Math.ceil(pts.reduce((l,p,i)=>i?l+Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1]):0,0)*S/3));
  for(let i=0;i<=n;i++){const u=i/n*m,k=Math.min(m-1,u|0),t=u-k,g=q=>pts[Math.max(0,Math.min(m,q))],
    v=i/n*(ws.length-1),kk=Math.min(ws.length-2,v|0),f=ss(0,1,v-kk);
    const p=[cr(g(k-1)[0],g(k)[0],g(k+1)[0],g(k+2)[0],t)*S,cr(g(k-1)[1],g(k)[1],g(k+1)[1],g(k+2)[1],t)*S,Math.max(.35,lerp(ws[kk],ws[kk+1],f))*S];
    if(i)len+=Math.hypot(p[0]-P[i-1][0],p[1]-P[i-1][1]);p[3]=len;P.push(p)}
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(const p of P){const r=p[2]+8;x0=Math.min(x0,p[0]-r);x1=Math.max(x1,p[0]+r);y0=Math.min(y0,p[1]-r);y1=Math.max(y1,p[1]+r)}
  x0=Math.max(0,x0|0);y0=Math.max(0,y0|0);x1=Math.min(W-1,x1|0);y1=Math.min(H-1,y1|0);
  const bw=x1-x0+1,bh=y1-y0+1;if(bw<1||bh<1)return;
  const T=new Float32Array(bw*bh).fill(9),A=new Float32Array(bw*bh),R=new Float32Array(bw*bh),Q=new Float32Array(bw*bh);
  for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],dx=b[0]-a[0],dy=b[1]-a[1],l2=dx*dx+dy*dy||1e-6,r=Math.max(a[2],b[2])+7;
    const X0=Math.max(x0,Math.min(a[0],b[0])-r|0),X1=Math.min(x1,Math.max(a[0],b[0])+r|0),Y0=Math.max(y0,Math.min(a[1],b[1])-r|0),Y1=Math.min(y1,Math.max(a[1],b[1])+r|0);
    for(let y=Y0;y<=Y1;y++)for(let x=X0;x<=X1;x++){
      let u=((x-a[0])*dx+(y-a[1])*dy)/l2;u=u<0?0:u>1?1:u;
      const ex=x-a[0]-dx*u,ey=y-a[1]-dy*u,w=lerp(a[2],b[2],u),d=Math.sqrt(ex*ex+ey*ey)/w,k=(y-y0)*bw+x-x0;
      if(d<T[k]){T[k]=d;Q[k]=(dx*(y-a[1])-dy*(x-a[0]))/Math.sqrt(l2)/w;A[k]=lerp(a[3],b[3],u);R[k]=w}}}
  const q=rnd()*200,q2=rnd()*200;
  for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){const k=y*bw+x,t=Q[k];if(T[k]>8)continue;
    const px=x+x0,py=y+y0,w=R[k],s=A[k]/len;
    let e=(1-T[k])*w+(fbm(px/(9*S)+q,py/(9*S)+q2)-.5)*o.rough*2*S+(grain(px,py)-.5)*2*S;
    if(e<=0)continue;
    let c=ss(0,o.soft*S,e);
    const br=vn(t*w/(1.5*S)+q,A[k]/(46*S)+q2)*.6+vn(t*w/(3.6*S)+q2,A[k]/(80*S)+q)*.4;
    const dr=lerp(o.dry,o.dryEnd,Math.pow(s,o.pw));
    if(dr>0){const g=ss(.2,.8,br)*.68+ss(.3,.68,grain(px,py))*.32;c*=ss(dr-.13,dr+.13,g+(1-T[k])*.06)}
    let d=o.ink*lerp(1,o.end,s)*(1+o.side*t)*(.62+.76*fbm(px/(34*S)+q2,py/(34*S)+q))*(1-o.streak/2+o.streak*br);
    d*=1+o.pool*(1-ss(0,3.2*S,e))*(1-dr);
    if(o.mask)c*=o.mask(px,py);
    o.lay[py*W+px]+=Math.max(0,d*c)}
}

/* A wet blot: closed outline, edge pushed about by noise, pigment pooled at the drying line,
   and stretches of the edge left soft where it ran into wet paper. */
function wash(poly,o){
  o={ink:.5,rough:9,soft:2,bleed:9,pool:.35,lay:ink,var:.8,z:1,...o};const ez=(15*Math.max(.55,o.z)+3)*S;
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const[x,y]of poly){x0=Math.min(x0,x*S);x1=Math.max(x1,x*S);y0=Math.min(y0,y*S);y1=Math.max(y1,y*S)}
  const pad=26*S;x0=Math.max(0,x0-pad|0);y0=Math.max(0,y0-pad|0);x1=Math.min(W,x1+pad|0);y1=Math.min(H,y1+pad|0);
  const bw=x1-x0,bh=y1-y0,b=(o.blur||5)*S,c=new OffscreenCanvas(bw,bh),g=c.getContext('2d');
  g.filter=`blur(${b}px)`;g.beginPath();const n=poly.length,mid=i=>[(poly[i%n][0]+poly[(i+1)%n][0])/2*S-x0,(poly[i%n][1]+poly[(i+1)%n][1])/2*S-y0];
  g.moveTo(...mid(0));for(let i=1;i<=n;i++)g.quadraticCurveTo(poly[i%n][0]*S-x0,poly[i%n][1]*S-y0,...mid(i));g.fill();
  const D=g.getImageData(0,0,bw,bh).data,q=rnd()*200,q2=rnd()*200,f=new Float32Array(o.keep?bw*bh:0);
  for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){const k=y*bw+x,a=D[k*4+3]/255;if(a<.02)continue;
    const px=x+x0,py=y+y0;
    const e=(a-.5)*b*2.5+((vn(px/ez+q,py/ez+q2)-.5)*1.5+(fbm(px/ez*2.6+q2,py/ez*2.6+q)-.5)*1.5*ss(.45,.75,vn(px/ez*.6+q2,py/ez*.6)))*o.rough*S+(grain(px,py)-.5)*3*S;
    const wet=ss(.5,.72,vn(px/(26*S)+q2,py/(26*S)+q)),sf=lerp(o.soft,o.bleed,wet)*S;
    let v=ss(-sf*.35,sf*.65,e);if(o.keep){f[k]=v;continue}
    if(v<=0)continue;
    let d=o.ink*(1-o.var/2+o.var*ss(.25,.75,fbm(px/(20*S)+q2,py/(20*S)+q)))*(.86+.28*grain(px,py));
    d*=1+o.pool*Math.exp(-Math.pow((e-1.6*S)/(1.5*S),2))*(1-wet);
    if(o.dry){const br=vn(px/(2*S)*o.ny-py/(2*S)*o.nx+q,(px*o.nx+py*o.ny)/(50*S))*.6+grain(px,py)*.4;d*=ss(o.dry-.1,o.dry+.12,br)}
    if(o.mask)v*=o.mask(px,py);
    o.lay[py*W+px]+=d*v}
  if(o.keep)return(px,py)=>{const x=px-x0,y=py-y0;return x<0||y<0||x>=bw||y>=bh?0:f[y*bw+x]};
}

/* A wash plus a solid silhouette under it, so no koi below shows through its thin spots.
   The seed is put back so the silhouette does not change the strokes that follow. */
function veil(name,poly,o){const s0=seed;LAYERS[name].cover=wash(poly,{...o,keep:1,rough:2*o.z,soft:1.5,bleed:3*o.z,blur:2.5*o.z});seed=s0;wash(poly,o)}

/* ---------- koi ---------- */
const HX=[0,.012,.035,.08,.15,.25,.35,.5,.65,.8,.9,1,1.1],HY=[.012,.036,.055,.076,.096,.108,.106,.091,.068,.045,.034,.03,.03];
const hw=x=>{if(x<=0)return HY[0];for(let i=1;i<HX.length;i++)if(x<=HX[i])return lerp(HY[i-1],HY[i],(x-HX[i-1])/(HX[i]-HX[i-1]));return .03};

function koi({x,y,L,rot=0,bend=[0,0],s=1,kind}){
  seed=s*7919+13;for(let i=0;i<9;i++)rnd();
  // spine: heading along the body, integrated; every mark below is placed on it
  const M=140,sp=[];let cx=0,cy=0;
  const hd=u=>{const v=Math.max(0,Math.min(1,u/1.25))*(bend.length-1),k=Math.min(bend.length-2,v|0);return rot+lerp(bend[k],bend[k+1],ss(0,1,v-k)*.5+(v-k)*.5)};
  for(let i=0;i<=M;i++){const u=i/100;sp.push([cx,cy]);cx+=Math.cos(hd(u))*.01;cy+=Math.sin(hd(u))*.01}
  const c0=sp[55];
  const at=(u,v)=>{const a=hd(u);let p;if(u<0)p=[sp[0][0]+Math.cos(a)*u,sp[0][1]+Math.sin(a)*u];else{const k=Math.min(M-1,u*100|0),f=u*100-k;p=[lerp(sp[k][0],sp[k+1][0],f),lerp(sp[k][1],sp[k+1][1],f)]}
    return[x+(p[0]-c0[0]-Math.sin(a)*v)*L,y+(p[1]-c0[1]+Math.cos(a)*v)*L]};
  const B=(u,r)=>at(u,r*hw(u));                       // r: -1..1 across the body
  const Z=L/600, st=(p,w,o)=>stroke(p.map(q=>at(...q)),w.map(v=>v*L),{rough:2.2*Z,...o});
  const sb=(p,w,o)=>stroke(p.map(q=>B(...q)),w.map(v=>v*L),{rough:2.2*Z,...o});
  const wb=(p,o)=>wash(p.map(q=>B(...q)),{z:Z,rough:9*Z,bleed:10*Z,blur:5*Z,...o});
  const dark=kind==='sumi', out=[];
  for(let u=0;u<=1.02;u+=.04)out.push(B(u,-1+j(.02)));for(let u=1.02;u>=0;u-=.04)out.push(B(u,1+j(.02)));
  const body=wash(out,{keep:1,rough:2*Z,soft:1.5,bleed:3*Z,blur:2.5*Z});
  LAYERS.body.cover=body;
  const off=(a,b)=>1-body(a,b);                       // keeps a sliver of bare paper beside the body

  /* fins: one pale wet paddle, then loaded dabs pulled through it, running dry at the rim */
  const F=dark?1.5:1;
  for(const e of[-1,1]){
    part(e>0?'fin':'spare');           // one fin is kept; pond code mirrors it
    const open=.98+j(.16),n=7,ru=.235+j(.01),rv=e*.094,g=1+j(.09);
    const len=f=>(.135+.085*Math.sin((f*.72+.24)*Math.PI))*g, tip=(f,k,b=.022)=>{const a=lerp(1.08,.2,f)*open,l=len(f)*k;return[ru+f*.035+Math.cos(a)*l-b*k*Math.sin(a),rv+e*(Math.sin(a)*l+b*k*Math.cos(a))]};
    const pad=[[ru-.004,rv*.9]];for(let i=0;i<=6;i++)pad.push(tip(i/6,.93+j(.05),0));pad.push([ru+.05,rv*.95]);
    veil(e>0?'fin':'spare',pad.map(q=>at(...q)),{ink:.17*F,z:Z,rough:7*Z,bleed:12*Z,blur:4*Z,pool:.12,var:1});
    for(let i=0;i<n;i++){const f=i/(n-1)+j(.03),l=.9+j(.12);
      st([[ru+f*.035,rv],tip(f,l*.35),tip(f,l*.7),tip(f,l,.012)],[.004,.0095,.0185+j(.004),.007],
        {ink:(.3+j(.13))*F,end:.35,dry:.12,dryEnd:.72+j(.08),pw:1.3,pool:.08,side:.5*e,streak:1.1,soft:2.4,rough:3.4*Z})}
    for(let i=0;i<5;i++){const f=(i+.4+j(.3))/5,l=.5+rnd()*.42;
      st([[ru+f*.035,rv],tip(f,l*.5),tip(f,l,.012)],[.0036,.0021,.0006],{ink:(.7+rnd()*.6)*F,end:.4,dryEnd:.55,rough:.8*Z})}
    st([[ru-.004,rv],tip(-.03,.45),tip(-.02,.88)],[.0042,.0052,.0012],{ink:1.15*F,end:.5,dryEnd:.62,rough:1.2*Z}); // leading ray
    part('body');
    const pu=.53+j(.018);
    st([[pu,e*.072],[pu+.055,e*(.108+j(.008))],[pu+.12,e*(.112+j(.014))]],[.005,.0155,.005],{ink:.36*F,end:.4,dryEnd:.68,mask:off,streak:1,pool:.1,rough:3*Z});
    if(rnd()<.8)st([[pu,e*.075],[pu+.05,e*.105],[pu+.1,e*(.115+j(.01))]],[.0035,.003,.0006],{ink:.85*F,end:.5,dryEnd:.55,mask:off});
  }
  /* tail: a wet veil, then pulls that leave the wrist together and part */
  part('tail');
  {const fl=j(.03),q=(f,k)=>{const a=Math.abs(f),l=lerp(.185,.275,Math.pow(a,1.3))*(f<0?tl:1);return[.985+l*k,f*.125*Math.pow(Math.max(0,k),.92)+Math.sign(f)*.012*Math.sin(k*3)+fl*k*k]},tl=1+j(.13);
   const v=[[.97,-.02]];for(const f of[-1,-.7,-.35,0,.35,.7,1])v.push(q(f,.92+j(.05)));v.push([.97,.02]);
   veil('tail',v.map(p=>at(...p)),{ink:.17*F,z:Z,rough:7*Z,bleed:12*Z,blur:4*Z,pool:.1,var:1});
   for(const f0 of[-1,-.82,-.6,-.34,.1,.38,.62,.85,1]){const f=f0+j(.05),k=.98+j(.1),a=Math.abs(f0);
     st([q(f*.8,-.05),q(f,.3*k),q(f,.68*k),q(f,k)],[.006,.0115,.0175+j(.004),.005],
      {ink:(.27+.12*a+j(.12))*F,end:.6,dry:.1,dryEnd:.74+j(.07),pw:1.25,streak:1.1,pool:.1,side:-.4*Math.sign(f),soft:2.2,rough:3.2*Z})}
   for(const f of[-1.02,-.7,-.4,.25,.55,1.0]){const k=.6+rnd()*.35;
     st([q(f*.3,-.03),q(f,.4*k),q(f,k)],[.003,.0028,.0007],{ink:.95*F,end:.5,dryEnd:.6,rough:.9*Z})}}

  part('body');
  const lit=s%2?1:-1;                                // the lighter side
  /* body */
  if(dark){
    // two side-loaded pulls: ink heavy toward the spine, thin at the flank
    const pull=(a,r,w,o)=>{const us=[a,a+.05,.38,.5,.64,.8,.93,1.0];sb(us.map((u,n)=>[u,r+(n>5?j(.05):0)]),us.map((u,n)=>hw(u)*w*[.62,.92,1,1,1,1,1,.9][n]),{end:.9,streak:1.15,pool:.15,rough:3.4*Z,pw:1.3,...o})};
    pull(.232,-.3*lit,.7,{ink:1.25,side:.3*lit,dry:.08,dryEnd:.5});
    pull(.226,.5*lit,.5,{ink:1.0,side:-.55*lit,dry:.16,dryEnd:.62});
    pull(.3,.02,.17,{ink:.9,end:.6,dry:.2,dryEnd:.7});
    wb([[.012,-.5],[.05,-.95],[.13,-1],[.18,-.9],[.19,-.3],[.185,.3],[.17,.92],[.12,1],[.05,.92],[.01,.5],[.0,0]],{ink:.95,rough:4*Z,var:1,mask:body});
    wb([[.05,-.3],[.12,-.6],[.19,-.4],[.2,.35],[.12,.5],[.06,.3]],{ink:.9,bleed:20*Z,var:1.2,mask:body});
  }else for(const e of[-1,1]){
    // damp grey under the flank turns the form
    const us=[.2,.34,.48,.62,.78,.95];
    sb(us.map(u=>[u,e*(.8+j(.05))]),us.map(u=>hw(u)*.24),{ink:e===lit?.1:.27,end:.8,side:.3*e,soft:2.5,pool:.25,streak:1.2,dry:.12,dryEnd:.6,pw:.9,rough:7*Z,mask:body});
    sb([[.03,e*.75],[.09,e*.78],[.16,e*.8]],[.01,.017,.012],{ink:.16,soft:3,pool:.2,rough:5*Z,streak:.8,dryEnd:.4,mask:body});
  }
  /* contour: three separate pulls a side with the brush lifted between them */
  const C=dark?.7:1;
  for(const e of[-1,1]){const k=()=>1+j(.045),h=e===lit?.72:1.25,cut=.4+j(.07),cu2=.7+j(.06),w=a=>a.map(v=>v*h*(1+j(.25)));
    sb([[.0,e*.25],[.012,e*.95],[.04,e*k()],[.09,e*k()],[.15,e*1.0],[.2,e*1.03]],w([.0018,.0036,.0068,.0022,.0042,.0008]),{ink:1.6*C,end:.7,dryEnd:.4,rough:1.3*Z});
    sb([[.225+j(.015),e*1.0],[.3,e*k()],[cut,e*1.02],[cut+.09,e*k()]],w([.0012,.0085,.0045,.0006]),{ink:1.4*C,end:.55,dryEnd:.66,rough:1.6*Z,streak:.8});
    if(e!==lit)sb([[cut+.05+rnd()*.05,e*1],[cu2-.08,e*k()],[cu2,e*1.03]],w([.0008,.005,.0006]),{ink:.9*C,end:.6,dry:.15,dryEnd:.62,rough:1.4*Z});
    sb([[cu2+.05,e*1],[.87,e*1.05],[.96,e*1.08],[1.03,e*1.4]],w([.0008,.0036,.0068,.001]),{ink:1.5*C,dryEnd:.5,rough:1.4*Z});
  }

  /* markings */
  const R=(p,d=.95,o)=>{wb(p,{ink:d,lay:red,mask:body,pool:.3,...o});
    const mx=p.reduce((a,q)=>a+q[0],0)/p.length,my=p.reduce((a,q)=>a+q[1],0)/p.length;  // second drop while wet
    wb(p.map(q=>[lerp(mx+.012,q[0],.55),lerp(my-.1,q[1],.6)]),{ink:d*.42,lay:red,mask:body,bleed:26*Z,soft:12*Z,pool:0})};
  const K=(p,d=2,o)=>{wb(p,{ink:d,mask:body,var:.9,pool:.15,...o})};
  const Q=(p,w,d,lay=ink)=>sb(p,w,{ink:d,lay,end:.8,dry:.1,dryEnd:.7,mask:body,streak:1,rough:4*Z,pool:.2});
  if(kind==='kohaku'){
    R([[.045,-.35],[.07,-.72],[.13,-.62],[.19,-.95],[.27,-1.1],[.34,-.9],[.36,-.35],[.33,.1],[.37,.5],[.3,.72],[.24,.45],[.17,.62],[.1,.5],[.05,.28]]);
    R([[.45,.1],[.47,.7],[.52,1.15],[.6,1.15],[.66,.6],[.71,.2],[.67,-.35],[.59,-.55],[.55,-.2],[.49,-.45]]);
    Q([[.29,.3],[.36,.42],[.43,.36]],[.026,.022,.006],.6,red);Q([[.6,.35],[.68,.1],[.76,.12]],[.022,.02,.006],.65,red);
    Q([[.79,-.9],[.83,-.1],[.9,.35],[.97,.3]],[.016,.024,.018,.006],1.05,red);
  }
  if(kind==='kohaku2'){
    R([[.05,.1],[.06,.6],[.12,.75],[.17,.3],[.15,-.4],[.08,-.5]]);
    R([[.24,-.5],[.27,.4],[.25,1.1],[.36,1.15],[.44,.6],[.5,.75],[.56,.1],[.5,-.6],[.42,-.3],[.35,-1.1],[.27,-1.1]]);
    Q([[.64,1],[.7,.3],[.79,-.1],[.88,-.3]],[.016,.028,.022,.006],1.05,red);Q([[.46,.1],[.55,.2],[.61,.1]],[.026,.02,.006],.6,red);
  }
  if(kind==='tancho'){
    R([[.062,-.05],[.066,.42],[.1,.6],[.145,.5],[.172,.12],[.16,-.42],[.115,-.6],[.075,-.44]],1.15,{rough:4.5*Z});
  }
  if(kind==='showa'){
    R([[.1,-.55],[.13,.1],[.12,.7],[.2,.95],[.28,.6],[.33,.2],[.29,-.5],[.2,-.75]],1.0);
    R([[.5,-.2],[.5,-1.1],[.62,-1.15],[.7,-.5],[.69,.4],[.6,.75],[.54,.4]],1.0);
    K([[.018,-.9],[.03,-.3],[.06,-.42],[.085,.22],[.115,.3],[.125,-.3],[.17,-.42],[.2,-.75],[.235,-1.2],[.1,-1.2]],1.9);
    K([[.27,1.15],[.27,.35],[.33,-.1],[.36,-.65],[.42,-1.15],[.51,-1.1],[.47,-.3],[.5,.35],[.44,.7],[.4,1.15]],2.1);
    K([[.66,1.15],[.65,.5],[.71,.05],[.74,-.5],[.82,-.4],[.84,.4],[.78,1.15]],1.9);
    Q([[.88,-1],[.93,-.1],[1.03,.2]],[.014,.02,.012],1.7);
    sb([[.45,.3],[.53,.42],[.62,.55],[.68,.6]],[.02,.017,.012,.004],{ink:1.6,dry:.3,dryEnd:.76,mask:body,streak:1});
    Q([[.255,1.05],[.3,.3],[.37,-.35],[.43,-1.2]],[.03,.034,.03,.02],1.3);Q([[.67,1.2],[.7,.3],[.78,-.55],[.86,-.9]],[.02,.022,.018,.006],1.2);
  }
  if(kind==='bekko'){
    K([[.225,-.2],[.22,-1.1],[.3,-1.2],[.4,-1.1],[.43,-.6],[.36,-.45],[.33,.2],[.27,.1]],1.7);
    K([[.41,.45],[.43,1.15],[.56,1.2],[.63,.9],[.57,.55],[.6,.05],[.53,-.25],[.5,.3]],1.8);
    Q([[.61,-1.1],[.66,-.55],[.74,-.35],[.84,-.6]],[.018,.02,.014,.004],1.8);
    Q([[.79,1.1],[.84,.5],[.93,.35]],[.012,.012,.004],1.6);
  }

  /* scales: only where the brush cared to go */
  for(let u=.29;u<.86;u+=.034){const h=hw(u),n=Math.max(2,Math.round(h/.0155)),o=(Math.round(u/.034)&1)*.5;
    for(let i=-n;i<=n;i++){const r=(i+o)/n*.86;if(Math.abs(r)>.84)continue;
      if(vn(u*9+s*5,r*1.7+s*3)<(dark?.5:.56)||rnd()<.16)continue;
      const v=r*h,dv=h/n*.42,uu=u+j(.004);
      st([[uu-.006,v-dv],[uu+.011,v-dv*.5],[uu+.013,v+dv*.4],[uu-.004,v+dv]],[.0007,.0017,.0014,.0005],{ink:dark?1.1:.55+rnd()*.35,rough:.6*Z,mask:body,dryEnd:.25})}}

  /* dorsal: one written line, with rays raked to one side */
  {const e=s%2?1:-1;
   sb([[.35,0],[.42,.05*e],[.52,-.04*e],[.62,.05*e],[.7,.22*e]],[.0015,.0085,.006,.0045,.0008],{ink:2.1,end:.75,dry:.05,dryEnd:.5,rough:1.6*Z});
   for(let i=0;i<7;i++){const u=.41+i*.038+j(.006);st([[u,0],[u+.03,e*.012],[u+.052+j(.008),e*(.026+j(.005))]],[.0024,.0018,.0005],{ink:1.3,end:.6,dryEnd:.5,rough:.6*Z})}
   sb([[.74,.02],[.83,-.03],[.93,0]],[.0008,.0022,.0006],{ink:.9,dryEnd:.5,rough:.7*Z})}

  /* head: gill covers, brow, nostrils, mouth, eyes, barbels */
  for(const e of[-1,1]){const q=j(.007);
    sb([[.158+q,e*.38],[.19+q,e*.55],[.207+q,e*.8],[.2+q,e*1.02]],[.001,.0036,.0046,.0012],{ink:dark?2:1.35,dryEnd:.35,rough:1*Z});
    const eu=.082+j(.004),ev=e*.0715,z=.0105;
    st([[eu-.004,ev],[eu+.004,ev+e*.0012]],[z*.88,z*.8],{ink:3.2,rough:1*Z,pool:0,streak:0});
    st([[eu-.017,ev-e*.004],[eu-.003,ev-e*.0145],[eu+.019,ev-e*.007]],[.0009,.0026,.0008],{ink:1.6,rough:.7*Z});
    st([[.033,e*.02],[.038,e*.0235]],[.0025,.0018],{ink:1.9,rough:.5*Z});
    st([[.014,e*.034],[-.012,e*(.052+j(.005))],[-.024+j(.006),e*(.078+j(.01))]],[.0026,.0017,.0006],{ink:1.4,end:.8,rough:.5*Z,dryEnd:.2});
    sb([[.055,e*.18],[.09,e*.26],[.135,e*.2]],[.0006,.0016,.0005],{ink:.6,rough:.6*Z,dryEnd:.4});
  }
  st([[.004,-.03],[-.004,-.008],[-.003,.013],[.007,.032]],[.0012,.004,.0032,.001],{ink:1.7,rough:.9*Z});
}
