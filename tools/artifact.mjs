import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
export const validId = id => typeof id==='string' && /^[A-Za-z0-9_-]+$/.test(id);
export const validCommit = id => typeof id==='string' && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(id);
export const organizations={cnb:'gingerman_test',github:'ai-work-app'};
export const origins = {
  cnb:'https://cnb.cool/'+organizations.cnb+'/ai-work-plugins.git',
  github:'https://github.com/'+organizations.github+'/ai-work-plugins.git'
};
export function relativeFile(root, file){
  const rel=path.relative(root,path.resolve(root,file));
  if(!rel || path.isAbsolute(rel) || rel.split(path.sep)[0]==='..')throw Error('Invalid package path: '+file);
  return rel.split(path.sep).join('/');
}
export async function inventory(root){
  const files=[];
  async function walk(dir){
    for(const item of await fs.readdir(dir,{withFileTypes:true})){
      if(item.name==='.git')continue;
      const file=path.join(dir,item.name);
      if(item.isDirectory())await walk(file);
      else if(item.isFile()){
        const bytes=await fs.readFile(file);
        files.push([relativeFile(root,file),bytes.length,digest(bytes)]);
      }else throw Error('Expected regular file: '+item.name);
    }
  }
  await walk(root);
  files.sort(([a],[b])=>Buffer.compare(Buffer.from(a),Buffer.from(b)));
  return {hash:digest(JSON.stringify(files)),files};
}
export async function inspect(root){
  const manifest=JSON.parse(await fs.readFile(path.join(root,'manifest.json'),'utf8'));
  const {id,name,version,main='main.mjs'}=manifest;
  if(!validId(id)||!name||typeof version!=='string'||!version.trim())throw Error('manifest.json: id, name, version');
  if(typeof main!=='string'||!main.endsWith('.mjs')||path.isAbsolute(main))throw Error('manifest.json: main (.mjs)');
  const entry=relativeFile(root,main);
  const {hash,files}=await inventory(root);
  if(!files.some(([f])=>f===entry))throw Error('Missing plugin entry: '+main);
  return {id,version,manifest,entry,hash,files};
}

// Read the Git objects, bypassing autocrlf, smudge filters and export-ignore.
export async function materialize(git, commit, root){
  if(!validCommit(commit))throw Error('Expected a full Git commit ID');
  const rows=(await git(['ls-tree','-rz',commit])).toString().split('\0').filter(Boolean).map(line=>{
    const tab=line.indexOf('\t'), [mode,type,oid]=line.slice(0,tab).split(' '), file=line.slice(tab+1);
    if(type!=='blob'||!/^100(644|755)$/.test(mode)||file.includes('\\')||file.split('/').some(p=>p.toLowerCase()==='.git')||relativeFile(root,file)!==file)
      throw Error('Invalid package file: '+file);
    return {oid,file,mode};
  });
  await fs.mkdir(root,{recursive:true});
  const data=await git(['cat-file','--batch'],rows.map(r=>r.oid+'\n').join(''));
  let i=0;
  for(const {oid,file,mode} of rows){
    const end=data.indexOf(10,i), [actual,kind,length]=data.toString('ascii',i,end).split(' ');
    if(actual!==oid||kind!=='blob')throw Error('Missing Git object: '+oid);
    const target=path.join(root,file);
    await fs.mkdir(path.dirname(target),{recursive:true});
    i=end+1;
    await fs.writeFile(target,data.subarray(i,i+Number(length)),{flag:'wx',mode:mode==='100755'?0o755:0o644});
    i+=Number(length)+1;
  }
}
