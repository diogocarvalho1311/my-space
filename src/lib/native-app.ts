/** Narrow, origin-restricted messages connect the shared platform to its installed Android shell. */
interface NativeWindow extends Window {
  MySpaceNative?:{postMessage:(message:string)=>void};
  Capacitor?:{isNativePlatform?:()=>boolean};
}
/** Native installs suppress browser installation prompts; ordinary browser/PWA behavior stays available. */
export function isNativeApp():boolean {return typeof window!=='undefined'&&!!((window as NativeWindow).MySpaceNative||(window as NativeWindow).Capacitor?.isNativePlatform?.());}
/** Opens Google's authorization in the system browser so no Google password is entered in a WebView. */
export function requestNativeCalendarConnection():boolean {
  const bridge=(window as NativeWindow).MySpaceNative;if(!bridge)return false;
  bridge.postMessage(JSON.stringify({type:'connectCalendar'}));return true;
}
/** Hands a PDF to Android's save dialog without exposing a filesystem path or requesting storage permission. */
export function saveNativePdf(bytes:ArrayBuffer,filename:string):boolean {
  const bridge=(window as NativeWindow).MySpaceNative;if(!bridge)return false;
  const data=new Uint8Array(bytes);let binary='';
  for(let offset=0;offset<data.length;offset+=32768)binary+=String.fromCharCode(...data.subarray(offset,offset+32768));
  bridge.postMessage(JSON.stringify({type:'savePdf',filename,bytes:btoa(binary)}));return true;
}
