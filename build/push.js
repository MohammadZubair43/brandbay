/* ================= POP-UP NOTIFICATIONS (Web Push) ================= */
const VAPID_PUBLIC_KEY="__VAPID_PUBLIC_KEY__";
const pushConfigured=()=>!VAPID_PUBLIC_KEY.startsWith("__");
const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const isStandalone=()=>{try{return matchMedia("(display-mode: standalone)").matches||navigator.standalone===true}catch(e){return false}};
const pushSupported=()=>"serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window&&(location.protocol==="https:"||location.hostname==="localhost");
function b64ToU8(s){const p="=".repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from(b,c=>c.charCodeAt(0))}
async function swReg(){return (await navigator.serviceWorker.getRegistration("/"))||navigator.serviceWorker.register("/sw.js",{scope:"/"})}
/* on | off | blocked | ios-homescreen | unsupported | unconfigured */
async function pushState(){
  if(!pushConfigured())return "unconfigured";
  if(!pushSupported())return isIOS&&!isStandalone()?"ios-homescreen":"unsupported";
  if(Notification.permission==="denied")return "blocked";
  try{const r=await navigator.serviceWorker.getRegistration("/");const sub=r&&await r.pushManager.getSubscription();return sub&&Notification.permission==="granted"?"on":"off"}catch(e){return "off"}
}
async function refreshPush(rebind){ui.push=await pushState();if(ui.push==="unconfigured"||ui.push==="unsupported"){render();return}
  if(rebind&&ui.push==="on"){try{const r=await navigator.serviceWorker.getRegistration("/");const sub=await r.pushManager.getSubscription();await savePushSub(sub)}catch(e){console.error(e)}}
  render()}
async function savePushSub(sub){const j=sub.toJSON();await q(sb.rpc("save_push_subscription",{p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth,p_user_agent:navigator.userAgent}))}
async function enablePush(){
  try{const perm=await Notification.requestPermission();
    if(perm!=="granted"){toast(perm==="denied"?"Notifications are blocked. Allow them in your browser settings.":"No problem. You can turn alerts on later in Settings.");return refreshPush()}
    const r=await swReg();await navigator.serviceWorker.ready;
    const sub=await r.pushManager.getSubscription()||await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64ToU8(VAPID_PUBLIC_KEY)});
    await savePushSub(sub);toast("Alerts are on for this device");
  }catch(e){console.error(e);toast("Couldn't turn on alerts: "+friendly(e))}
  refreshPush()}
async function disablePush(keepBrowser){
  if(!pushConfigured()||!pushSupported())return;
  try{const r=await navigator.serviceWorker.getRegistration("/");const sub=r&&await r.pushManager.getSubscription();
    if(sub){await sb.rpc("remove_push_subscription",{p_endpoint:sub.endpoint});if(!keepBrowser)await sub.unsubscribe()}}catch(e){console.error(e)}
  if(!keepBrowser){toast("Alerts are off for this device");refreshPush()}}
const pushDismissKey=()=>"brandbay-push-dismissed-"+S.current;
function pushDismissed(){try{return localStorage.getItem(pushDismissKey())==="1"}catch(e){return false}}
function pushBanner(){
  if(pushDismissed())return "";
  if(ui.push==="off")return `<div class="card pushcard"><div><b>Get BrandBay alerts on this device</b><p class="muted" style="font-size:14px;margin-top:2px">New shoots, approvals and messages pop up even when the site is closed.</p></div><div class="actions"><button class="btn primary small" data-act="pushon" type="button">Turn on alerts</button><button class="btn ghost small" data-act="pushlater" type="button">Not now</button></div></div>`;
  if(ui.push==="ios-homescreen")return `<div class="card pushcard"><div><b>Get BrandBay alerts on your iPhone</b><p class="muted" style="font-size:14px;margin-top:2px">Tap <b>Share</b>, then <b>Add to Home Screen</b>. Open BrandBay from your home screen and turn on alerts there.</p></div><div class="actions"><button class="btn ghost small" data-act="pushlater" type="button">Got it</button></div></div>`;
  return "";
}
function pushCard(){const st=ui.push||"unsupported";if(st==="unconfigured")return "";
  const txt={on:"Alerts are <b>on</b> for this device.",off:"Alerts are <b>off</b> for this device.",blocked:"Alerts are <b>blocked</b> by your browser. Allow notifications for this site in your browser settings, then reload the page.","ios-homescreen":"On iPhone, add BrandBay to your home screen first (Share → Add to Home Screen), then open it from there to turn on alerts.",unsupported:"This browser doesn't support pop-up alerts. Try Chrome, Edge or Safari."}[st];
  return `<div class="card"><h3>Pop-up alerts</h3><p style="font-size:14px">${txt}</p><p class="muted" style="font-size:13px;margin:6px 0 12px">New shoots, approvals, messages and reminders pop up on this device even when BrandBay is closed.</p>
  ${st==="on"?`<button class="btn small" data-act="pushoff" type="button">Turn off on this device</button>`:st==="off"?`<button class="btn small primary" data-act="pushon" type="button">Turn on alerts</button>`:""}</div>`}
if("serviceWorker" in navigator)navigator.serviceWorker.addEventListener("message",e=>{const u=e.data&&e.data.go;if(!u)return;try{const h=decodeURIComponent(new URL(u,location.href).hash.slice(1));if(h)go(h)}catch(_){}});
