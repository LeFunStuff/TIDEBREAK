import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
const port=8766,origin='http://127.0.0.1:'+port;
const child=spawn(process.execPath,[new URL('../tools/ai-bridge-server.mjs',import.meta.url).pathname],{env:{...process.env,TIDEBREAK_PORT:String(port)},stdio:['ignore','pipe','pipe']});
let stderr='';child.stderr.setEncoding('utf8');child.stderr.on('data',chunk=>stderr+=chunk);
try{
 let config=null,lastError=null;
 for(let i=0;i<40;i++){try{const response=await fetch(origin+'/bridge/config');if(response.ok){config=await response.json();break}}catch(e){lastError=e}await delay(150)}
 assert.ok(config?.token,'Local helper must start and publish an auth token: '+(lastError?.message||stderr));
 const headers={'Content-Type':'application/json',Authorization:'Bearer '+config.token};
 const initialize=await fetch(origin+'/mcp',{method:'POST',headers,body:JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'tidebreak-qa',version:'1.0'}}})});
 assert.equal(initialize.status,200,'Authenticated MCP initialize must succeed');
 const init=await initialize.json();
 assert.equal(init.result.protocolVersion,'2024-11-05');
 assert.equal(init.result.serverInfo.version,'0.0.3.8');
 const listed=await fetch(origin+'/mcp',{method:'POST',headers,body:JSON.stringify({jsonrpc:'2.0',id:2,method:'tools/list'})});
 const list=await listed.json();
 const names=list.result.tools.map(t=>t.name);
 for(const name of ['get_game_status','capture_screenshot','inspect_world_objects','get_boundary_analysis','run_lab_analysis','control_game','set_input','release_inputs','production_replay'])assert.ok(names.includes(name),'MCP tool missing: '+name);
 const page=await fetch(origin+'/tools/dev-lab.html');
 assert.equal(page.status,200,'Local helper must serve the Development Lab');
 assert.match(await page.text(),/dev-lab-v38\.js/);
 console.log('TIDEBREAK local MCP HTTP transport, tool catalogue and Lab server passed.');
}finally{child.kill('SIGINT');await Promise.race([new Promise(resolve=>child.once('exit',resolve)),delay(1500)])}
