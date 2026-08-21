const fs=require('fs'),path=require('path');
const {decode,encode}=require('./png');
const [,,file,X,Y,W,H,Z]=process.argv;
const img=decode(fs.readFileSync(file));
const x=+X,y=+Y,w=+W,h=+H,z=+(Z||1);
const out=Buffer.alloc(w*z*h*z*4);
for(let j=0;j<h*z;j++)for(let i=0;i<w*z;i++){
  const sx=Math.min(img.width-1,x+Math.floor(i/z)),sy=Math.min(img.height-1,y+Math.floor(j/z));
  const s=(sy*img.width+sx)*4,d=(j*w*z+i)*4;
  out[d]=img.data[s];out[d+1]=img.data[s+1];out[d+2]=img.data[s+2];out[d+3]=255;
}
const p=path.join(path.dirname(file),'crop.png');
fs.writeFileSync(p,encode({width:w*z,height:h*z,data:out}));
console.log('wrote',p,w*z+'x'+h*z);
