(() => {
 const output=document.getElementById('output'), stage=document.getElementById('stage'), fileInput=document.getElementById('file');
 const density=document.getElementById('density'), motion=document.getElementById('motion'), color=document.getElementById('color');
 const modeBtn=document.getElementById('modeBtn'), pauseBtn=document.getElementById('pauseBtn'), invertBtn=document.getElementById('invertBtn'), resetBtn=document.getElementById('resetBtn'), hint=document.getElementById('hint');
 const ramp='@%#*+=-:. '; let image=null, mode='interactive', paused=false, invert=false, mouse={x:.5,y:.5}, frame=0, last='';
 const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d',{willReadFrequently:true});
 stage.addEventListener('pointermove',e=>{const r=stage.getBoundingClientRect();mouse.x=(e.clientX-r.left)/r.width;mouse.y=(e.clientY-r.top)/r.height});
 fileInput.addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;const url=URL.createObjectURL(f);const im=new Image();im.onload=()=>{image=im;hint.style.display='none';URL.revokeObjectURL(url);};im.src=url;});
 modeBtn.onclick=()=>{mode=mode==='interactive'?'terminal':'interactive';modeBtn.textContent='Mode: '+(mode==='interactive'?'Interactive':'Terminal');stage.classList.toggle('terminal',mode==='terminal');stage.classList.toggle('interactive',mode==='interactive')};
 pauseBtn.onclick=()=>{paused=!paused;pauseBtn.textContent=paused?'Resume':'Pause'};
 invertBtn.onclick=()=>invert=!invert;
 color.oninput=()=>output.style.color=color.value;
 resetBtn.onclick=()=>{density.value=12;motion.value=45;color.value='#65ff9a';output.style.color=color.value;invert=false;mouse={x:.5,y:.5}};
 function render(){
   requestAnimationFrame(render); if(paused||!image)return; frame+=.035;
   const cols=Number(density.value)*8; const aspect=image.height/image.width; const rows=Math.max(1,Math.round(cols*aspect*.48));
   canvas.width=cols;canvas.height=rows;ctx.drawImage(image,0,0,cols,rows);const pixels=ctx.getImageData(0,0,cols,rows).data;
   let result='';const strength=Number(motion.value)/100;
   for(let y=0;y<rows;y++){for(let x=0;x<cols;x++){
     const i=(y*cols+x)*4;let lum=(pixels[i]*.299+pixels[i+1]*.587+pixels[i+2]*.114)/255;
     if(invert)lum=1-lum;
     const wave=Math.sin(x*.23+frame)*Math.cos(y*.18-frame*.7)*strength*.18;
     const drift=(mode==='interactive'?Math.sin((x/cols-mouse.x)*9+(y/rows-mouse.y)*9+frame)*strength*.08:Math.sin(frame+x*.07+y*.09)*strength*.035);
     lum=Math.max(0,Math.min(1,lum+wave+drift));
     const idx=Math.min(ramp.length-1,Math.floor((1-lum)*(ramp.length-1)));result+=ramp[idx];
   }result+='\n';}
   if(result!==last){output.textContent=result;last=result}
 }
 render();
})();