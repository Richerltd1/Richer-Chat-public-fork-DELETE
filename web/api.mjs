export class APIError extends Error {
  constructor(status,code){super(code);this.status=status;this.code=code;}
}
export function createAPI({getToken,fetcher=globalThis.fetch}) {
  return async function request(path,{method='GET',body}={}) {
    if(typeof path!=='string'||!path.startsWith('/api/')||/[\\\r\n#]/.test(path)||path.includes('..'))throw new Error('INVALID_API_PATH');
    const token=await getToken();
    if(!token)throw new APIError(401,'UNAUTHENTICATED');
    let response;
    try {response=await fetcher(path,{method,headers:{Authorization:`Bearer ${token}`,...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10_000)});}
    catch{throw new APIError(0,'NETWORK_ERROR');}
    let data;
    try{data=await response.json();}catch{throw new APIError(response.status,'INVALID_RESPONSE');}
    if(!response.ok)throw new APIError(response.status,typeof data.error==='string'?data.error:'REQUEST_FAILED');
    return data;
  };
}
export function safeText(value) {
  return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
