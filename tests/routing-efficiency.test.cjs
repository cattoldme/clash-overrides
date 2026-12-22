const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
function output(script) {
  const context=vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..',script),'utf8'),context);
  return JSON.parse(JSON.stringify(context.main({dns:{enable:true},proxies:[{name:'香港 Test',type:'ss',
    server:'192.0.2.1',port:10000,cipher:'aes-128-gcm',password:'TEST-ONLY'}]})));
}
for(const script of ['clash-overrides.js','flclash-single.js','flclash-mobile.js']) {
  test(script+' has a complete provider graph with no unused downloads',()=>{
    const c=output(script);
    const providers=Object.keys(c['rule-providers']);
    const used=c.rules.filter(r=>r.startsWith('RULE-SET,')).map(r=>r.split(',')[1]);
    assert.equal(providers.length,38);
    assert.deepEqual(new Set(providers),new Set(used));
    for(const key of Object.keys(c.dns['nameserver-policy']).filter(k=>k.startsWith('rule-set:')))
      for(const name of key.slice(9).split(','))assert(providers.includes(name),'missing '+name);
  });
  test(script+' uses the scoped Bahamut category and GitHub cloud hosts before Microsoft',()=>{
    const c=output(script);
    const github=c.rules.indexOf('RULE-SET,GitHubDomain,GitHub,no-resolve');
    assert(github>=0);
    const residual=c.rules.indexOf('RULE-SET,GitHub,GitHub,no-resolve');
    assert(residual>c.rules.indexOf('GEOSITE,cn,DIRECT'));
    assert(residual<c.rules.indexOf('RULE-SET,GlobalDomain,Proxies,no-resolve'));
    const domestic=c.rules.indexOf('GEOSITE,disney@cn,DIRECT');
    assert(domestic>=0 && domestic<c.rules.indexOf('RULE-SET,Disney,Streaming,no-resolve'));
    assert.deepEqual(c.dns['nameserver-policy']['geosite:disney@cn'],c.dns.nameserver);
    assert(github<c.rules.indexOf('RULE-SET,Microsoft,Microsoft,no-resolve'));
    assert(!c.rules.includes('GEOSITE,github,GitHub'),'bundled github includes all Azure Blob Storage');
    assert.equal(c['rule-providers'].GitHubDomain.behavior,'domain');
    assert.equal(c['rule-providers'].GitHubDomain.url,
      'https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/github.yaml');
    assert.deepEqual(c.rules.filter(r=>r.split(',')[2]==='Bahamut'),['GEOSITE,bahamut,Bahamut']);
    assert(!Object.hasOwn(c['rule-providers'],'Bahamut'));
  });
  test(script+' gives DNS the same Steam web exceptions and domestic CDN precedence as routing',()=>{
    const {dns}=output(script),policy=dns['nameserver-policy'],keys=Object.keys(policy);
    const order=['geosite:private','rule-set:SteamWeb','rule-set:SteamCN,GameDownload',
      'geosite:microsoft@cn,apple-cn,category-games@cn','geosite:gfw'];
    for(const [i,key] of order.entries()) {
      assert(keys.includes(key),key);
      if(i>0)assert(keys.indexOf(order[i-1])<keys.indexOf(key),key);
    }
    assert.deepEqual(policy[order[1]],dns.fallback);
    for(const i of [2,3])assert.deepEqual(policy[order[i]],dns.nameserver);
    const foreign=keys.find(k=>k.startsWith('rule-set:')&&k.slice(9).split(',').includes('GitHubDomain'));
    assert(keys.indexOf(foreign)>keys.indexOf('geosite:cn'));
    assert.deepEqual(policy[foreign],dns.fallback);
    assert.deepEqual(new Set(foreign.slice(9).split(',')),new Set([
      'TikTok','GitHubDomain','YouTube','Netflix','AmazonPrimeVideo','Disney','HBO','myTVSUPER','UNext','Radiko','NHK']));
    assert(!keys.some(k=>k.includes('Global')),'do not send generic CDN domains to the remote resolvers');
  });
  test(script+' checks HTTP 204 instead of counting error pages as healthy',()=>{
    const groups=output(script)['proxy-groups'].filter(group=>group.type!=='select');
    assert(groups.length>0);
    for(const group of groups) {
      assert.equal(group['expected-status'],'204');
      assert.equal(group.timeout,script==='flclash-single.js'?3000:5000);
      assert.equal(group['max-failed-times'],script==='clash-overrides.js'?5:3);
    }
  });
  test(script+' uses maintained domain sources for Disney HBO and YouTube',()=>{
    const providers=output(script)['rule-providers'];
    for(const [name,category] of [['Disney','disney'],['HBO','hbo'],['YouTube','youtube']]) {
      assert.equal(providers[name].behavior,'domain');
      assert.equal(providers[name].url,
        'https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/'+category+'.yaml');
    }
  });
  test(script+' matches Global and Apple domains before their complete classical residuals',()=>{
    const c=output(script);
    for(const [name,target] of [['Global','Proxies'],['Apple','Apple']]) {
      const i=c.rules.indexOf('RULE-SET,'+name+'Domain,'+target+',no-resolve');
      assert(i>=0);
      assert.equal(c.rules[i+1],'RULE-SET,'+name+','+target+',no-resolve');
      const domain=c['rule-providers'][name+'Domain'],residual=c['rule-providers'][name];
      assert.equal(domain.behavior,'domain');
      assert.equal(domain.url,'https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/'+name+'/'+name+'_Domain.yaml');
      assert.equal(residual.behavior,'classical');
      assert.equal(residual.url,'https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/'+name+'/'+name+'.yaml');
      assert(i<c.rules.indexOf('GEOIP,CN,DIRECT'));
    }
  });
}

for(const [name,positive,negative] of [
  ['github',['github.com','gh.io','octocaptcha.com','productionresultssa0.blob.core.windows.net',
    'copilotprodattachments.blob.core.windows.net','production-copilot-host-westus.webpubsub.azure.com'],
    ['unrelated.blob.core.windows.net','tenant.webpubsub.azure.com','other.s3.amazonaws.com',
      'productionresultssa0.blob.core.windows.net.example.org']],
  ['bahamut',['ani.gamer.com.tw','bahamut.com.tw','bahamut.akamaized.net','gamer-cds.cdn.hinet.net',
    'gamer2-cds.cdn.hinet.net'],['ocsp.digicert.com','edgedl.me.gvt1.com','www.hinet.net','other.akamaized.net']],
  ['disney',['www.disneyplus.com','api.bamgrid.com'],
    ['tenant123.execute-api.us-east-1.amazonaws.com','assets.adobedtm.com','sdk.iad-01.braze.com','cws.conviva.com']],
  ['hbo',['www.hbo.com','www.max.com'],
    ['tenant123.execute-api.ap-southeast-1.amazonaws.com','tenant123.execute-api.us-east-1.amazonaws.com','players.brightcove.net']],
  ['youtube',['www.youtube.com','video.googlevideo.com'],
    ['edgedl.me.gvt1.com','redirector.gvt1.com','redirector.gvt2.com']],
])test(name+' reviewed upstream keeps platform hosts without unrelated shared services',()=>{
  const payload=fs.readFileSync(path.join(__dirname,'fixtures',name+'.yaml'),'utf8').split(/\r?\n/)
    .filter(line=>/^\s*-\s+/.test(line)).map(line=>line.trim().replace(/^-\s+/,''));
  const matches=host=>payload.some(rule=>rule.startsWith('+.')
    ?host===rule.slice(2)||host.endsWith(rule.slice(1)):host===rule);
  for(const host of positive)assert(matches(host),host);
  for(const host of negative)assert(!matches(host),host);
});
