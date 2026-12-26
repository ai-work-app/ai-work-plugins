import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {materialize,validCommit} from './artifact.mjs';

export const here=path.dirname(fileURLToPath(import.meta.url));
export const main=url=>process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(url);
export async function temporary(run){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ai-work-market-'));
  try{return await run(dir);}
  finally{await fs.rm(dir,{recursive:true,force:true,maxRetries:3});}
}
export const json=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export async function save(file,value){
  await fs.mkdir(path.dirname(file),{recursive:true});
  await fs.writeFile(file,JSON.stringify(value,null,2)+'\n');
}
export function run(cwd,exe,args,input,env=process.env){
  return new Promise((resolve,reject)=>{
    const child=execFile(exe,args,{cwd,env,encoding:'buffer',maxBuffer:512*1024*1024},(e,out,err)=>{
      if(e)reject(Error(exe+' '+args[0]+': '+err.toString().trim(),{cause:e}));
      else resolve(out);
    });
    child.stdin.on('error',e=>{if(e.code!=='EPIPE')reject(e);});
    child.stdin.end(input);
  });
}
export function repository(cwd,env={}){
  const git=(args,input)=>run(cwd,'git',args,input,{...process.env,GIT_TERMINAL_PROMPT:'0',...env});
  git.text=async(...args)=>(await git(args)).toString().trim();
  return git;
}
export async function remoteTree(url,ref,consume){
  return temporary(async dir=>{
    const git=repository(dir);
    await git(['init','-q']);
    await git(['fetch','-q','--depth=1','--no-tags','--',url,ref]);
    const commit=await git.text('rev-parse','FETCH_HEAD');
    if(validCommit(ref)&&commit!==ref)throw Error('Commit mismatch');
    const root=path.join(dir,'tree');
    await materialize(git,commit,root);
    return consume(root,commit,git);
  });
}
export async function head(url,ref='refs/heads/ai-work'){
  const row=await repository(process.cwd()).text('ls-remote','--',url,ref);
  return row.split(/\s/)[0];
}
