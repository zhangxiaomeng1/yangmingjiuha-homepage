(() => {
  const scene = document.querySelector('.cat-scene');
  if (!scene) return;
  const button = scene.querySelector('.cat-tap');
  const status = scene.querySelector('.cat-status');
  const pupils = scene.querySelector('.cat-pupils');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let sleepTimer;
  let soundOn = true, ctx;
  const toggle = scene.querySelector('.scene-sound');
  if (toggle) {
    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      soundOn = !soundOn;
      toggle.setAttribute('aria-pressed',String(soundOn));
      toggle.textContent = soundOn ? toggle.dataset.soundOn : toggle.dataset.soundOff;
      if(soundOn) playFx('computer');
    });
  }
  // Original short, interaction-triggered effects. No melody or autoplay.
  function playFx(kind) {
    if(!soundOn) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      ctx ||= new Audio();
      const play = () => {
        const t=ctx.currentTime;
        if(kind==='plane'){
          const dur=2.1,b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*dur),ctx.sampleRate),a=b.getChannelData(0);
          let last=0;for(let i=0;i<a.length;i++){last=(last+(Math.random()*2-1)*.32)/1.32;a[i]=last;}
          const src=ctx.createBufferSource(), f=ctx.createBiquadFilter(),g=ctx.createGain();
          src.buffer=b;f.type='bandpass';f.Q.value=.7;f.frequency.setValueAtTime(340,t);f.frequency.exponentialRampToValueAtTime(900,t+.7);f.frequency.exponentialRampToValueAtTime(240,t+dur);
          g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(.24,t+.32);g.gain.exponentialRampToValueAtTime(.001,t+dur);
          src.connect(f).connect(g).connect(ctx.destination);src.start(t);src.stop(t+dur);return;
        }
        const o=ctx.createOscillator(), gain=ctx.createGain(), filter=ctx.createBiquadFilter();
        o.type = kind === 'cat' ? 'triangle' : 'sine';
        filter.type='lowpass';filter.frequency.value=kind==='cat'?1500:2400;
        const dur=kind==='cat'?.47:.22;
        o.frequency.setValueAtTime(kind==='cat'?410:240,t);
        o.frequency.exponentialRampToValueAtTime(kind==='cat'?680:560,t+.075);
        o.frequency.exponentialRampToValueAtTime(kind==='cat'?260:360,t+dur*.85);
        gain.gain.setValueAtTime(.001,t);
        gain.gain.exponentialRampToValueAtTime(kind==='cat'?.12:.09,t+.045);
        gain.gain.exponentialRampToValueAtTime(.001,t+dur);
        o.connect(filter).connect(gain).connect(ctx.destination);o.start(t);o.stop(t+dur+.01);
      };
      if(ctx.state==='suspended') ctx.resume().then(play).catch(()=>{}); else play();
    } catch {}
  }
  button.hidden = false;
  const computer = scene.querySelector('.computer-tap');
  if (computer) {
    computer.hidden = false;
    computer.addEventListener('click', () => {
      const on = scene.classList.toggle('computer-on');
      computer.setAttribute('aria-pressed',String(on));computer.querySelector('.object-hint').textContent=on?computer.dataset.hintOn:computer.dataset.hintOff;
      computer.setAttribute('aria-label',on?computer.dataset.off:computer.dataset.on);
      status.textContent=on?computer.dataset.onMessage:computer.dataset.offMessage;playFx('computer');
    });
  }
  function sleep() {
    scene.classList.remove('cat-awake');
    button.setAttribute('aria-pressed','false');button.querySelector('.object-hint').textContent=button.dataset.hintOff;
    status.textContent = scene.dataset.sleep;
    pupils.style.transform = '';
  }
  button.addEventListener('click', () => {
    clearTimeout(sleepTimer);
    if(scene.classList.contains('cat-awake')) { sleep(); return; }
    scene.classList.remove('cat-awake');
    void scene.offsetWidth;
    scene.classList.add('cat-awake');
    button.setAttribute('aria-pressed','true');button.querySelector('.object-hint').textContent=button.dataset.hintOn;
    status.textContent = scene.dataset.awake;
    playFx('cat');
    sleepTimer = setTimeout(sleep, 3300);
  });
  scene.addEventListener('pointermove', event => {
    if (reduced.matches || event.pointerType === 'touch' || !scene.classList.contains('cat-awake')) return;
    const r = scene.getBoundingClientRect();
    const x = Math.max(-4, Math.min(4, (event.clientX - r.x - r.width*.48)/r.width*10));
    const y = Math.max(-2, Math.min(2, (event.clientY - r.y - r.height*.15)/r.height*5));
    pupils.style.transform = 'translate(' + x + 'px,' + y + 'px)';
  });
  scene.addEventListener('pointerleave', () => { pupils.style.transform = ''; });
  const plane = document.querySelector('.plane-flight');
  if (plane && typeof plane.animate === 'function') {
    let flight;
    const homeAngle=-13;
    const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
    const mix=(a,b,t)=>a+(b-a)*t;
    function shortest(from,to){return ((to-from+180)%360+360)%360-180;}
    plane.addEventListener('click', () => {
      if(flight || reduced.matches) { if(reduced.matches) playFx('plane'); return; }
      const r=plane.getBoundingClientRect(), sx=r.left+r.width/2, sy=r.top+r.height/2;
      const margin=Math.max(46,Math.hypot(r.width,r.height)/2+30);
      const left=margin,right=Math.max(left,innerWidth-margin),top=margin,bottom=Math.max(top,innerHeight-margin);
      const j=(span)=> (Math.random()-.5)*span;
      const pt=(x,y)=>({x:clamp(x,left,right),y:clamp(y,top,bottom)});
      const a=pt(left+innerWidth*.16+j(40),top+innerHeight*.12+j(40));
      const b=pt(left+innerWidth*.15+j(40),bottom-innerHeight*.15+j(40));
      const c=pt(right-innerWidth*.11+j(40),bottom-innerHeight*.12+j(40));
      const start={x:sx,y:sy};
      const route=Math.random()>.5?[start,a,b,c,start]:[start,c,b,a,start];
      // Closed Catmull–Rom curve with 64 points, eased at departure/arrival.
      function sample(i,t){
        const p0=route[(i+3)%4],p1=route[i],p2=route[i+1],p3=route[(i+2)%4];
        const value=(k)=>.5*((2*p1[k])+(-p0[k]+p2[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t*t+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*t*t*t);
        return pt(value('x'),value('y'));
      }
      const points=[start];for(let i=0;i<4;i++)for(let k=1;k<=16;k++)points.push(sample(i,k/16));points[points.length-1]=start;
      let angle=homeAngle;
      const frames=points.map((point,i)=>{
        const prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)];
        const target=Math.atan2(next.y-prev.y,next.x-prev.x)*180/Math.PI+45;
        const progress=i/(points.length-1);
        if(i===0)angle=homeAngle;else if(progress>.86)angle+=shortest(angle,homeAngle)*Math.min(1,(progress-.86)*12+.12);else angle+=shortest(angle,target)*.55;
        if(i===points.length-1)angle=homeAngle+360*Math.round((angle-homeAngle)/360);
        return{offset:progress,transform:'translate('+((point.x-sx).toFixed(2))+'px,'+((point.y-sy).toFixed(2))+'px) rotate('+angle.toFixed(2)+'deg)'};
      });
      document.documentElement.classList.add('plane-in-flight');plane.classList.add('is-flying');plane.setAttribute('aria-busy','true');playFx('plane');
      flight=plane.animate(frames,{duration:4800,easing:'cubic-bezier(.25,.1,.25,1)'});
      const finish=()=>{document.documentElement.classList.remove('plane-in-flight');plane.classList.remove('is-flying');plane.removeAttribute('aria-busy');flight=null;};
      flight.onfinish=finish;flight.oncancel=finish;
    });
  }
})();
