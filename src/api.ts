export type TreeCounts={unclaimedRng:number;unclaimedFixed:number};
export type User={tree:TreeCounts;isFixed:boolean;id:string;displayName:string;role:'user'|'admin';hasClaimed:boolean;shakeCount:number;claimedLink?:string;claimedGreeting?:string};
export type Result={tree:TreeCounts;shakeCount:number;greeting:string}&({firstClaim:true;link:string}|{firstClaim:false;claimedLink:string;claimedGreeting:string});
export async function api<T=void>(path:string,body?:unknown,method=body?'POST':'GET'):Promise<T>{
  const res=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await res.json();
  if(!res.ok){if(res.status===401&&path!=='login'&&path!=='me')location.reload();throw Error(data.error)}
  return data;
}
export const app=document.querySelector('main')!;
export const el=(id:string)=>document.getElementById(id)!;
export async function logout(){await api('logout',{});location.assign('/')}
