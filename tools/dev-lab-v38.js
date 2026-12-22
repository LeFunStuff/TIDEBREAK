(()=>{'use strict';
const $=id=>document.getElementById(id);
const api=()=>{try{return $('runtime')?.contentWindow?.TIDEBREAK_EDITOR||null}catch(_){return null}};
const style=document.createElement('style');
style.textContent=`
#v38-panel{position:fixed;z-index:20;left:14px;right:auto;bottom:48px;width:min(370px,calc(100vw - 28px));max-height:64vh;display:flex;flex-direction:column;background:#091d1f;border:1px solid #78948a;border-radius:8px;box-shadow:0 12px 36px #0009;color:#f1e6cf;font:11px system-ui}
#v38-panel header{display:flex;align-items:center;justify-content:space-between;padding:9px 11px;background:#173638;border-bottom:1px solid #46635e}
#v38-panel header strong{font:600 12px Georgia;color:#e8c88e}
#v38-tabs{display:flex;gap:4px;padding:7px;border-bottom:1px solid #34544e;flex-wrap:wrap}
#v38-tabs button{padding:6px 8px;font-size:9px}
#v38-body{padding:10px;overflow:auto;min-height:120px}
#v38-body pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#061517;border:1px solid #294843;padding:8px;border-radius:4px;color:#bcd0c1;font:10px/1.5 ui-monospace,monospace;max-height:32vh;overflow:auto}
#v38-body select{width:100%;margin:4px 0 8px;padding:7px;background:#061517;color:#f1e6cf;border:1px solid #55736c}
#v38-body .v38-row{display:flex;gap:6px;flex-wrap:wrap;margin:7px 0}
#v38-body .v38-note{color:#a9b9ac;line-height:1.45}
#v38-panel .v38-close{padding:4px 8px}
#v38-panel .v38-status{color:#8bc9c0;font:9px monospace}
@media(max-width:700px){#v38-panel{left:6px;right:auto;bottom:42px;width:calc(100vw - 12px);max-height:55vh}}
#v38-panel.collapsed{width:96px;max-height:42px;overflow:hidden}#v38-panel.collapsed header{padding:5px 7px}#v38-panel.collapsed header strong,#v38-panel.collapsed .v38-status,#v38-panel.collapsed #v38-tabs,#v38-panel.collapsed #v38-body{display:none}
`;
document.head.append(style);
const panel=document.createElement('section');panel.id='v38-panel';
panel.innerHTML='<header><strong>TIDEBREAK LAB · 0.0.3.8</strong><span class="v38-status" id="v38-status">RUNTIME WAITING</span><button class="v38-close" id="v38-toggle">LAB +</button><button class="v38-close" id="v38-close">×</button></header><nav id="v38-tabs"><button data-view="live" class="active">LIVE</button><button data-view="objects">OBJECTS</button><button data-view="bounds">BOUNDARIES</button><button data-view="events">EVENTS</button><button data-view="ai">AI BRIDGE</button></nav><div id="v38-body"></div>';
document.body.append(panel);panel.classList.add('collapsed');
let view='live',bridgeToken='',bridgeActive=false,pollTimer=0,lastEventCount=0;
const body=$('v38-body'),status=$('v38-status');
function show(viewName){view=viewName;document.querySelectorAll('#v38-tabs button').forEach(b=>b.classList.toggle('active',b.dataset.view===view));refresh()}
document.querySelectorAll('#v38-tabs button').forEach(b=>b.addEventListener('click',()=>show(b.dataset.view)));
$('v38-toggle').onclick=()=>{panel.classList.toggle('collapsed');$('v38-toggle').textContent=panel.classList.contains('collapsed')?'LAB +':'MINIMIZE'};
$('v38-close').onclick=()=>{bridgeActive=false;clearTimeout(pollTimer);api()?.releaseLabInputs();panel.remove()};
function pretty(value){return JSON.stringify(value,null,2)}
function refresh(){
 const a=api();if(!a){status.textContent='RUNTIME WAITING';body.textContent='Waiting for the embedded production runtime.';return}
 status.textContent='CONNECTED · '+(a.getRuntimeState?.().mode||'unknown').toUpperCase();
 if(view==='live'){const s=a.getRuntimeState(),p=s.player,perf=a.getPerformance?.()||{};body.innerHTML='<div class="v38-row"><button id="v38-start">START</button><button id="v38-pause">PAUSE</button><button id="v38-reset">RESET</button><button id="v38-release">RELEASE INPUTS</button></div><pre>'+pretty({fps:perf.fps?.toFixed?.(1),averageFrameMs:perf.averageFrameMs?.toFixed?.(2),worstFrameMs:perf.worstFrameMs?.toFixed?.(2),averageRenderMs:perf.averageRenderMs?.toFixed?.(2),worstRenderMs:perf.worstRenderMs?.toFixed?.(2),tick:s.tick,mode:s.mode,player:p,physics:s.physics,boundary:s.boundary})+'</pre><p class="v38-note">Frame timing is measured in this browser tab. A desktop Chromium pass cannot substitute for physical Android profiling.</p>';
  $('v38-start').onclick=()=>a.startGame();$('v38-pause').onclick=()=>a.pauseGame();$('v38-reset').onclick=()=>a.resetGame();$('v38-release').onclick=()=>a.releaseLabInputs();
 }else if(view==='objects'){const objects=a.getWorldObjects?.()||[];body.innerHTML='<label>OBJECT INSPECTOR</label><select id="v38-object"></select><pre id="v38-object-data"></pre><p class="v38-note">Includes type, index, position, dimensions, rotation and scalar runtime properties. Select objects on the World Workshop map to correlate their indices.</p>';const sel=$('v38-object');objects.forEach(o=>{const opt=document.createElement('option');opt.value=o.id;opt.textContent=o.id+' · '+Math.round(o.x)+', '+Math.round(o.y);sel.append(opt)});const draw=()=>{$('v38-object-data').textContent=pretty(objects.find(o=>o.id===sel.value)||{})};sel.onchange=draw;draw();
 }else if(view==='bounds'){const b=a.getBoundaryAnalysis?.()||{},layout=a.getLayout(),objects=a.getWorldObjects();body.innerHTML='<canvas id="v38-boundary-map" width="340" height="90" style="width:100%;height:auto;background:#061517;border:1px solid #34544e"></canvas><pre>'+pretty(b)+'</pre><p class="v38-note">Gold: authored world boundary · teal: moving-platform travel envelope · red: hazards · green: candidate links · amber: uncertain links. Candidate geometry is not proof of reachability or recoverability; state-space coverage is incomplete.</p>';const cv=$('v38-boundary-map'),g=cv.getContext('2d'),s=Math.min(cv.width/layout.world.width,cv.height/layout.world.height),ox=(cv.width-layout.world.width*s)/2,oy=(cv.height-layout.world.height*s)/2,px=x=>ox+x*s,py=y=>oy+y*s;g.fillStyle='#061517';g.fillRect(0,0,cv.width,cv.height);g.strokeStyle='#d8b77b';g.lineWidth=1.5;g.strokeRect(px(0),py(0),layout.world.width*s,layout.world.height*s);for(const o of objects){if(o.type==='platforms'){g.fillStyle='#b99a65';g.fillRect(px(o.x),py(o.y),Math.max(1,o.w*s),Math.max(1,o.h*s))}else if(o.type==='hazards'){g.fillStyle='#dc8070';g.fillRect(px(o.x),py(o.y),Math.max(1,o.w*s),Math.max(1,o.h*s))}else if(o.type==='moving'){const q=o.properties;g.strokeStyle='#82c7cf88';g.setLineDash([3,2]);g.strokeRect(px(o.x-(q.ampX||0)),py(o.y-(q.ampY||0)),Math.max(2,(o.w+2*(q.ampX||0))*s),Math.max(2,(o.h+2*(q.ampY||0))*s));g.setLineDash([])}}for(const link of b.candidateRouteLinks||[]){g.strokeStyle=link.status==='candidate-link'?'#8fc99a':'#e2ae70';g.lineWidth=1.5;g.beginPath();g.moveTo(px(link.from.x+200),py(link.from.y));g.lineTo(px(link.to.x+200),py(link.to.y));g.stroke()}const p=a.getRuntimeState().player;g.fillStyle='#fff';g.beginPath();g.arc(px(p.x+p.w/2),py(p.y+p.h/2),3,0,Math.PI*2);g.fill();
 }else if(view==='events'){const events=a.getEvents?.()||[];body.innerHTML='<div class="v38-row"><button id="v38-events-refresh">REFRESH LOG</button><button id="v38-events-export">EXPORT JSON</button></div><pre>'+pretty(events.slice(-100))+'</pre>'; $('v38-events-refresh').onclick=refresh;$('v38-events-export').onclick=()=>download('tidebreak-events-0.0.3.8.json',events);
 }else if(view==='ai'){body.innerHTML='<p class="v38-note">The local helper exposes a restricted MCP tool set. It can observe the live game, inspect objects, read diagnostics, run bounded production replays and hold approved movement inputs. It cannot execute arbitrary JavaScript or access the wider device.</p><div class="v38-row"><button id="v38-connect">CONNECT LOCAL BRIDGE</button><button id="v38-disconnect">DISCONNECT</button></div><pre id="v38-bridge-status">'+(bridgeActive?'Bridge connected and polling.':'Not connected. Open this Lab from the local helper at http://127.0.0.1:8765/tools/dev-lab.html.')+'</pre><p class="v38-note">Compatible MCP clients can use the local helper stdio transport or its authenticated HTTP endpoint. Remote ChatGPT access requires a secure reachable MCP host/tunnel; a browser-only API is not a remote connection.</p>';
  $('v38-connect').onclick=connectBridge;$('v38-disconnect').onclick=()=>{bridgeActive=false;clearTimeout(pollTimer);bridgeToken='';api()?.releaseLabInputs();$('v38-bridge-status').textContent='Disconnected · all movement inputs released.'};
 }
}
function download(name,data){const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
async function connectBridge(){try{const r=await fetch('/bridge/config',{cache:'no-store'});if(!r.ok)throw new Error('Local helper not found.');const c=await r.json();bridgeToken=c.token;bridgeActive=true;$('v38-bridge-status').textContent='Connected to '+c.endpoint+' · waiting for MCP commands.';pollBridge()}catch(e){$('v38-bridge-status').textContent='BRIDGE UNAVAILABLE · '+e.message+'\nLaunch: node tools/ai-bridge-server.mjs'}} 
async function pollBridge(){if(!bridgeActive)return;try{const r=await fetch('/bridge/next?token='+encodeURIComponent(bridgeToken),{cache:'no-store'});if(!r.ok)throw new Error('Bridge poll rejected');const packet=await r.json();if(packet.command){let result;try{result={ok:true,data:await execute(packet.command)}}catch(e){result={ok:false,error:e.message}}await fetch('/bridge/result',{method:'POST',headers:{'Content-Type':'application/json','X-TIDEBREAK-Token':bridgeToken},body:JSON.stringify({id:packet.command.id,result})})}}catch(e){if(view==='ai'&&$('v38-bridge-status'))$('v38-bridge-status').textContent='Bridge interrupted · '+e.message}pollTimer=setTimeout(pollBridge,100)}
async function execute(c){const a=api();if(!a)throw new Error('Runtime unavailable');const x=c.args||{};switch(c.name){
 case 'get_game_status':return {state:a.getRuntimeState(),performance:a.getPerformance()};
 case 'inspect_world_objects':return a.getWorldObjects();
 case 'get_boundary_analysis':return a.getBoundaryAnalysis();
 case 'run_lab_analysis':{if(x.kind==='boundary')return a.getBoundaryAnalysis();if(x.kind!=='route')throw new Error('Analysis kind must be route or boundary');const values={rx:x.startX??100,ry:x.startY??1498,gx:x.goalX??1250,gy:x.goalY??1180,rframes:Math.max(30,Math.min(900,Number(x.frames)||240))};for(const [id,value] of Object.entries(values)){const el=$(id);if(!el)throw new Error('Route solver panel is not ready');el.value=String(value)}window.__TIDEBREAK_ROUTE_ACTIONS=null;$('solve').click();return {result:$('routeResult').textContent,actions:window.__TIDEBREAK_ROUTE_ACTIONS||[],candidateOnly:true,authority:'Verify any candidate with production_replay'};}
 case 'read_event_log':return a.getEvents();
 case 'get_performance_metrics':return a.getPerformance();
 case 'capture_screenshot':return a.captureFrame();
 case 'control_game':if(x.action==='start')return a.startGame();if(x.action==='pause')return a.pauseGame();if(x.action==='reset')return a.resetGame();throw new Error('Unsupported game action');
 case 'set_input':{const action=x.action;if(!['left','right','jump','up','dash'].includes(action))throw new Error('Unsupported input');a.setLabInput(action,!!x.pressed);if(x.pressed){const ms=Math.max(50,Math.min(2000,Number(x.durationMs)||350));setTimeout(()=>a.setLabInput(action,false),ms)}return {accepted:true,action,pressed:!!x.pressed,durationMs:x.pressed?Math.max(50,Math.min(2000,Number(x.durationMs)||350)):0,state:a.getRuntimeState()}}
 case 'release_inputs':a.releaseLabInputs();return {released:true,state:a.getRuntimeState()};
 case 'production_replay':return a.runProductionReplay(x.frames,{sampleEvery:x.sampleEvery||12,goal:x.goal||undefined});
 default:throw new Error('Tool not allowed');
}}
show('live');
setInterval(()=>{if(panel.isConnected&&view==='live')refresh()},500);
window.TIDEBREAK_LAB_V38={version:'0.0.3.8',refresh,connectBridge,disconnect:()=>{bridgeActive=false;clearTimeout(pollTimer);api()?.releaseLabInputs()}};
})();