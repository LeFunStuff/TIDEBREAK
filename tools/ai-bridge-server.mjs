#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import readline from 'node:readline';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const port=Number(process.env.TIDEBREAK_PORT||8765),host='127.0.0.1',token=randomBytes(24).toString('hex');
const queue=[],pending=new Map();let nextId=1,browserSeen=0;
const tools=[
{name:'get_game_status',description:'Read live player state, movement resources, checkpoint, physics and boundary state.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
{name:'inspect_world_objects',description:'Inspect every authored gameplay object with type, coordinates, size, rotation and scalar properties.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
{name:'get_boundary_analysis',description:'Read the conservative world boundary, moving-platform sweep extents and explicitly provisional route-link analysis.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
{name:'read_event_log',description:'Read recent collision, death, pickup, checkpoint, restart, frame-stall and runtime-error events.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
{name:'get_performance_metrics',description:'Read measured FPS and average/worst animation-frame intervals from the game tab.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
{name:'control_game',description:'Start, pause or reset the game.',inputSchema:{type:'object',properties:{action:{type:'string',enum:['start','pause','reset']}},required:['action'],additionalProperties:false}},
{name:'set_input',description:'Press or release one approved movement input. Presses are automatically released after at most 2 seconds.',inputSchema:{type:'object',properties:{action:{type:'string',enum:['left','right','jump','up','dash']},pressed:{type:'boolean'},durationMs:{type:'integer',minimum:50,maximum:2000}},required:['action','pressed'],additionalProperties:false}},
{name:'release_inputs',description:'Release every AI-controlled movement input immediately.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
{name:'production_replay',description:'Run a bounded frame trace through the actual production update/physics loop. Maximum 3,600 frames.',inputSchema:{type:'object',properties:{frames:{type:'array',minItems:1,maxItems:3600,items:{type:'object',properties:{left:{type:'boolean'},right:{type:'boolean'},jump:{type:'boolean'},up:{type:'boolean'},dash:{type:'boolean'}},additionalProperties:false}},sampleEvery:{type:'integer',minimum:1,maximum:120},goal:{type:'object',properties:{x:{type:'number'},y:{type:'number'},tolerance:{type:'number'}},required:['x','y'],additionalProperties:false}},required:['frames'],additionalProperties:false}}
];
function json(res,status,obj){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Access-Control-Allow-Origin':'http://127.0.0.1:'+port,'Access-Control-Allow-Headers':'Content-Type, Authorization, X-TIDEBREAK-Token','Access-Control-Allow-Methods':'GET, POST, OPTIONS'});res.end(JSON.stringify(obj))}
function auth(req,provided){return provided===token}
function enqueue(name,args){if(!browserSeen||Date.now()-browserSeen>15000)throw new Error('No TIDEBREAK Lab tab is connected. Open http://127.0.0.1:'+port+'/tools/dev-lab.html');const id=String(nextId++);return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(id);reject(new Error('Browser did not answer the command within 12 seconds'))},12000);pending.set(id,{resolve:value=>{clearTimeout(timer);resolve(value)},reject});queue.push({id,name,args})})}
async function rpc(message){const id=message.id;if(message.method==='initialize')return {jsonrpc:'2.0',id,result:{protocolVersion:'2024-11-05',capabilities:{tools:{}},serverInfo:{name:'tidebreak-local-lab',version:'0.0.3.8'}}};if(message.method==='ping')return {jsonrpc:'2.0',id,result:{}};if(message.method==='tools/list')return {jsonrpc:'2.0',id,result:{tools}};if(message.method==='tools/call'){const name=message.params?.name,args=message.params?.arguments||{};if(!tools.some(t=>t.name===name))return {jsonrpc:'2.0',id,error:{code:-32602,message:'Tool not allowed'}};try{const result=await enqueue(name,args);const failed=result?.ok===false;return {jsonrpc:'2.0',id,result:{content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result,isError:failed}}}catch(e){return {jsonrpc:'2.0',id,result:{content:[{type:'text',text:e.message}],isError:true}}}}if(message.method?.startsWith('notifications/'))return null;return {jsonrpc:'2.0',id,error:{code:-32601,message:'Method not found'}}}
const server=http.createServer(async(req,res)=>{if(req.method==='OPTIONS'){res.writeHead(204,{'Access-Control-Allow-Origin':'http://127.0.0.1:'+port,'Access-Control-Allow-Headers':'Content-Type, Authorization, X-TIDEBREAK-Token','Access-Control-Allow-Methods':'GET, POST, OPTIONS'});return res.end()}
 const url=new URL(req.url,'http://'+host+':'+port);
 if(url.pathname==='/bridge/config'&&req.method==='GET')return json(res,200,{token,endpoint:'http://'+host+':'+port+'/mcp',transport:'streamable-http'});
 if(url.pathname==='/bridge/next'&&req.method==='GET'){if(!auth(req,url.searchParams.get('token')))return json(res,403,{error:'forbidden'});browserSeen=Date.now();return json(res,200,{command:queue.shift()||null})}
 if(url.pathname==='/bridge/result'&&req.method==='POST'){if(!auth(req,req.headers['x-tidebreak-token']))return json(res,403,{error:'forbidden'});let body='';for await(const chunk of req)body+=chunk;try{const packet=JSON.parse(body),p=pending.get(String(packet.id));if(p){pending.delete(String(packet.id));p.resolve(packet.result)}return json(res,200,{ok:true})}catch{return json(res,400,{error:'invalid result'})}}
 if(url.pathname==='/mcp'&&req.method==='POST'){const bearer=String(req.headers.authorization||'').replace(/^Bearer\s+/i,'');if(!auth(req,bearer))return json(res,401,{error:'unauthorized'});let body='';for await(const chunk of req)body+=chunk;try{const msg=JSON.parse(body),response=await rpc(msg);if(response)return json(res,200,response);res.writeHead(202);return res.end()}catch(e){return json(res,400,{error:e.message})}}
 let pathname;try{pathname=decodeURIComponent(url.pathname)}catch{return json(res,400,{error:'bad path'})}
 const target=path.resolve(root,'.'+pathname);if(target!==root&&!target.startsWith(root+path.sep))return json(res,403,{error:'forbidden'});
 fs.stat(target,(err,stat)=>{if(err||!stat.isFile())return json(res,404,{error:'not found'});const ext=path.extname(target),types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json'};res.writeHead(200,{'Content-Type':types[ext]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(target).pipe(res)});
});
server.listen(port,host,()=>{console.error('TIDEBREAK 0.0.3.8 local Lab: http://'+host+':'+port+'/tools/dev-lab.html');console.error('Authenticated MCP HTTP endpoint: http://'+host+':'+port+'/mcp');console.error('Bearer token: '+token);console.error('This helper binds to loopback only. Browser control requires the local Lab tab to remain open.')});
const rl=readline.createInterface({input:process.stdin,crlfDelay:Infinity});
rl.on('line',async line=>{try{const message=JSON.parse(line),response=await rpc(message);if(response)process.stdout.write(JSON.stringify(response)+'\n')}catch(e){process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32700,message:e.message}})+'\n')}});
process.on('SIGINT',()=>{server.close(()=>process.exit(0))});
