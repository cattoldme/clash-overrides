const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const copy = x => JSON.parse(JSON.stringify(x));
const config = names => ({proxies:names.map(name=>({name,type:'direct'}))});
const group = (c,name) => c['proxy-groups'].find(g=>g.name===name);
for (const script of ['flclash-single.js','flclash-mobile.js']) {
  const source=fs.readFileSync(path.join(__dirname,'..',script),'utf8');
  function load(shared) {
    const ctx=vm.createContext({});
    vm.runInContext(shared ? source : source.replace('SHARE_REGION_PROBES = true','SHARE_REGION_PROBES = false'),ctx);
    return c=>copy(ctx.main(c));
  }
  const normal=load(false), shared=load(true);
  test(script+' shares probes without changing order, manual nodes, defaults or rules',()=>{
    const names=['US 1','日本 1','HK 2','SG 1','TW 1','HK 1','DE 1'];
    for(let mask=1;mask<32;mask++) {
      const input=config(names.filter((_,i)=>i>=6 || (mask & (1<<(i%5)))));
      const original=copy(input), baseline=normal(input), c=shared(input);
      assert.deepEqual(input,original);
      assert(!baseline['proxy-providers']);
      assert.deepEqual(c.proxies,baseline.proxies,'preserve GLOBAL and post-script targets');
      assert.deepEqual(c.rules,baseline.rules);
      assert.deepEqual(c.dns,baseline.dns);
      assert.deepEqual(shared(c),c);
      for(const g of c['proxy-groups']) {
        const old=group(baseline,g.name);
        if(g.type==='select') {assert.deepEqual(g,old);continue;}
        assert.equal(g.type,old.type);
        const pools=g.use.map(k=>c['proxy-providers'][k]);
        assert.deepEqual(pools.flatMap(p=>p.payload.map(n=>n.name)),old.proxies);
        for(const p of pools) {
          assert.equal(p.type,'inline');
          assert.deepEqual(p['health-check'],{enable:true,url:old.url,interval:old.interval,lazy:true,timeout:old.timeout,'expected-status':'204'});
        }
      }
    }
  });
  test(script+' retains static membership for dependencies and ambiguous nodes',()=>{
    for(const data of [
      config(['HK JP']),config(['DE 1']),config(['HK 1','FlClash-HK']),
      {...config(['HK 1']),listeners:[{proxy:'HK 1'}]},
      {...config(['HK 1']),dns:{'nameserver-policy':{'+.example.org':['https://1.1.1.1/dns-query#HK%201']}}},
      {proxies:[{name:'HK 1',type:'direct'},{name:'JP 1',type:'direct','dialer-proxy':'HK 1'}]}
    ]) assert.deepEqual(shared(data),normal(data));
  });
  test(script+' keeps fixed mesh exits and independent copies of inline members',()=>{
    const original=config(['JP 1','HK 2','JP 3']);
    original.mesh={tailscale:{enable:true,'dialer-proxy':'JP 1'}};
    const ctx=vm.createContext({});
    vm.runInContext(source,ctx);
    const result=ctx.main(original);
    assert.deepEqual(copy(result.proxies),original.proxies);
    assert.equal(result.mesh.tailscale['dialer-proxy'],'JP 1');
    const pool=result['proxy-providers']['FlClash-JP'].payload;
    assert.deepEqual(copy(pool),[original.proxies[0],original.proxies[2]]);
    pool[0].name='changed';
    assert.equal(result.proxies[0].name,'JP 1');
  });
  test(script+' supports an entirely regional subscription',()=>{
    const c=shared(config(['JP 1']));
    assert.deepEqual(c.proxies,[{name:'JP 1',type:'direct'}]);
    assert.deepEqual(c['proxy-providers']['FlClash-JP'].payload,c.proxies);
    assert.deepEqual(group(c,'Manual').proxies,['REJECT']);
    assert.deepEqual(group(c,'Auto').use,['FlClash-JP']);
    assert.deepEqual(shared(c),c);
  });
}
