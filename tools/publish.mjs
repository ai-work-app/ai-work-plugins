import path from 'node:path';
import fs from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {main,repository,temporary,json,head} from './git.mjs';
import {materialize,inspect,relativeFile} from './artifact.mjs';

export async function recipe(root){
  const spec=await json(path.join(root,'ai-work.build.json'));
  if(!['linux','darwin','win32'].includes(spec.os)||!['arm64','x64'].includes(spec.arch))throw Error('Specify os and arch');
  if(!Array.isArray(spec.commands)||!spec.commands.every(c=>typeof c==='string'))throw Error('Expected commands[]');
  if(spec.lockfile)await fs.access(path.join(root,relativeFile(root,spec.lockfile)));
  return {...spec,output:relativeFile(root,spec.output)};
}
// Author CLI or disposable builder only. Never import author code into a coordinator.
export async function build(root,spec,env=process.env){
  if(spec.os!==process.platform||spec.arch!==process.arch)throw Error('Requires '+spec.os+'/'+spec.arch);
  if(spec.node&&spec.node!==process.versions.node)throw Error('Requires Node.js '+spec.node);
  for(const command of spec.commands)await new Promise((resolve,reject)=>{
    const child=spawn(command,{cwd:root,shell:true,env,stdio:'inherit'});
    child.on('error',reject);
    child.on('close',code=>code===0?resolve():reject(Error('Build failed: '+code)));
  });
  const folder=path.join(root,spec.output);
  relativeFile(await fs.realpath(root),await fs.realpath(folder));
  return folder;
}
export async function publish(cwd,remote='origin'){
  return temporary(async tmp=>{
    const git=repository(cwd),source=await git.text('rev-parse','HEAD');
    const url=await git.text('remote','get-url',remote);
    const root=path.join(tmp,'src');
    await materialize(git,source,root);
    const folder=await build(root,await recipe(root));
    const {files,hash,version,id}=await inspect(folder);
    const index=repository(cwd,{GIT_INDEX_FILE:path.join(tmp,'publish.index')});
    await index(['read-tree','--empty']);
    const entries=[];
    for(const [name] of files){
      const file=path.join(folder,name),mode=(await fs.stat(file)).mode&0o111?'100755':'100644';
      const oid=(await git(['hash-object','-w','--stdin'],await fs.readFile(file))).toString().trim();
      entries.push(mode+' '+oid+'\t'+name+'\0');
    }
    await index(['update-index','-z','--index-info'],entries.join(''));
    const tree=await index.text('write-tree'),parent=await head(url);
    if(parent)await git(['fetch','--no-tags',remote,'refs/heads/ai-work']);
    const commit=await git.text('commit-tree',tree,...(parent?['-p',parent]:[]),'-m',id+' '+version+'\n\nSource-Commit: '+source);
    await git(['push',remote,commit+':refs/heads/ai-work']);
    return {id,version,hash,source,commit};
  });
}
if(main(import.meta.url))console.log(await publish(process.cwd(),process.argv[2]));
