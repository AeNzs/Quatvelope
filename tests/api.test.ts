import {beforeAll,afterAll,expect,test} from 'vitest';
import {createApp} from '../server/routes.ts';
import {once} from 'node:events';
import type {AddressInfo} from 'node:net';
process.env.ADMIN_PASSWORD='only-for-test';process.env.ADMIN_ID='testadmin';
const app=createApp(':memory:');
const server=app.listen(0,'127.0.0.1');
let admin='';
async function call(path:string,cookie='',body?:unknown,expected=200,method=body?'POST':'GET'){
  const res=await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/${path}`,{method,headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const value=await res.json();expect(res.status,JSON.stringify(value)).toBe(expected);
  return {value,cookie:res.headers.get('set-cookie')?.split(';')[0]||''};
}
const add=async (id:string,extra={})=>{
  await call('admin/users',admin,{id,password:'test-pass',displayName:id,...extra});
  return call('login','',{id,password:'test-pass'});
};
beforeAll(async()=>{
  if(!server.listening)await once(server,'listening');
  admin=(await call('login','',{id:'testadmin',password:'only-for-test'})).cookie;
});
afterAll(()=>{server.close();app.locals.db.close()});
test('admin only',async()=>{
  await call('admin/overview','',undefined,401);
  const {cookie}=await add('visitor');await call('admin/overview',cookie,undefined,403);
  await call('claim',admin,{},403);
});
test('fixed reward stays private until claim and survives replay',async()=>{
  const link='https://example.org/fixed', greeting='Untuk kamu';
  const {cookie,value}=await add('special',{mode:'fixed',fixedLink:link,fixedGreeting:greeting});
  for(const profile of [value,(await call('me',cookie)).value]){
    expect(profile).toMatchObject({isFixed:true,tree:{unclaimedFixed:1}});
    expect(JSON.stringify(profile)).not.toContain(link);expect(JSON.stringify(profile)).not.toContain(greeting);
  }
  expect((await call('claim',cookie,{})).value).toEqual({firstClaim:true,link,greeting,shakeCount:1,tree:{...value.tree,unclaimedFixed:0}});
  expect((await call('claim',cookie,{})).value).toMatchObject({firstClaim:false,claimedLink:link,claimedGreeting:greeting,shakeCount:2,tree:{...value.tree,unclaimedFixed:0}});
  expect((await call('me',cookie)).value.claimedLink).toBe(link);
});
test('parallel opens, unique RNG, empty stock and reset',async()=>{
  const urls=['https://example.org/a','https://example.org/b'];
  await call('admin/rng-links',admin,{urls});
  const before=(await call('me',admin)).value.tree.unclaimedRng;
  const a=await add('a'),b=await add('b'),c=await add('c');
  expect(c.value).toMatchObject({isFixed:false,tree:{unclaimedRng:before+3}});
  const results=(await Promise.all([call('claim',a.cookie,{}),call('claim',a.cookie,{})])).map(r=>r.value);
  expect(results.filter(x=>x.firstClaim)).toHaveLength(1);
  for(const r of results)expect(r.tree.unclaimedRng).toBe(before+2);
  const first=results.find(x=>x.firstClaim).link;
  expect(results.find(x=>!x.firstClaim).claimedLink).toBe(first);
  const second=(await call('claim',b.cookie,{})).value.link;
  expect([first,second].sort()).toEqual(urls);
  await call('claim',c.cookie,{},409);expect((await call('me',c.cookie)).value.shakeCount).toBe(0);
  expect((await call('admin/overview',admin)).value.stats.remaining).toBe(0);
  await call('admin/users/a/reset-claim',admin,{});
  expect((await call('admin/overview',admin)).value.stats.remaining).toBe(1);
  expect((await call('me',admin)).value.tree.unclaimedRng).toBe(before+2);
  expect((await call('claim',a.cookie,{})).value).toMatchObject({firstClaim:true,link:first});
});
