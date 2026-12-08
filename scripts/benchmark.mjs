import {generateSecret,deriveKey,seal,open} from '../extension/crypto.mjs';

const key=await deriveKey(generateSecret(),'benchmark');

console.log('bytes,repeat,encrypt_ms,decrypt_ms,json_bytes');

for(const size of [128,1024,4096,8192]){
 const text='x'.repeat(size);
 for(let i=-5;i<30;i++){
  const t=performance.now(), m=await seal(key,'benchmark','Alice',text), e=performance.now();
  const decoded=await open(key,m,'benchmark'), d=performance.now();
  if(decoded!==text)
    throw Error('Round trip failed');
  if(i>=0)
    console.log([size,i+1,(e-t).toFixed(6),(d-e).toFixed(6),Buffer.byteLength(JSON.stringify(m))].join(','));
 }
}
