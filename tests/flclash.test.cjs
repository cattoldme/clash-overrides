const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(process.env.FLCLASH_SCRIPT_PATH || path.join(__dirname, '..', 'flclash-single.js'), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));
function load() {
  const context = vm.createContext({});
  vm.runInContext(source, context, {timeout: 1000});
  return config => context.main(config);
}
function input() {
  return {proxies: [{name: '日本 Test', type: 'ss', server: '192.0.2.1', port: 10000,
    cipher: 'aes-128-gcm', password: 'TEST-ONLY'}]};
}
test('single file supplies DNS and full geodata without a companion YAML', () => {
  const out = plain(load()(input()));
  assert(out.dns, 'standalone script must supply a DNS object');
  assert.equal(out.dns.enable, true);
  assert.equal(out.dns.ipv6, false);
  assert.equal(out.dns['enhanced-mode'], 'fake-ip');
  assert.equal(out.dns['listen'], '127.0.0.1:1053');
  assert.equal(out['geo-auto-update'], true);
  assert.equal(out['geo-update-interval'], 24);
  assert(!Object.hasOwn(out['geox-url'],'geoip'));
  assert(out['geox-url'].mmdb.endsWith('/geoip.metadb'));
  assert(out['geox-url'].geosite.endsWith('/geosite.dat'));
  assert(out.dns.fallback.every(url => url.endsWith('#Proxies')));
  assert(out.rules.includes('RULE-SET,GlobalDomain,Proxies,no-resolve'));
});
test('keeps nodes, hosts and client switches while adding nested defaults', () => {
  const config = {...input(), mode: 'rule', ipv6: true, 'mixed-port': 7890,
    hosts: {'router.lan': '192.0.2.2'}, tun: {enable: false, stack: 'gvisor', mtu: 1400},
    profile: {'tracing': false}};
  const original = plain(config);
  const out = plain(load()(config));
  for (const key of ['hosts', 'mode', 'ipv6', 'mixed-port']) assert.deepEqual(out[key], original[key]);
  for (const key of ['enable', 'stack', 'mtu']) assert.deepEqual(out.tun[key], original.tun[key]);
  assert(!Object.hasOwn(out.profile,'tracing'));
  assert.deepEqual(out['proxy-providers']['FlClash-JP'].payload,original.proxies);
  assert.equal(out.profile['store-fake-ip'], true);
  assert.deepEqual(config, original);
});

test('intercepts both UDP and TCP DNS while preserving the client TUN switch', () => {
  for (const enabled of [true, false, undefined]) {
    const config = input();
    if (enabled !== undefined) config.tun = {enable: enabled};
    const out = plain(load()(config));
    assert.deepEqual(out.tun['dns-hijack'], ['any:53', 'tcp://any:53']);
    assert.equal(out.tun.enable, enabled);
  }
});
test('preserves private DNS and blacklist compatibility entries', () => {
  const config = {...input(), dns: {'nameserver-policy': {'+.office.example': ['192.0.2.53']},
    'fake-ip-filter': ['+.custom.example']}};
  const out = plain(load()(config));
  assert.deepEqual(out.dns['nameserver-policy']['+.office.example'], ['192.0.2.53']);
  for (const value of ['+.custom.example', '+.localhost', '+.weixin.qq.com']) assert(out.dns['fake-ip-filter'].includes(value));
});
for (const mode of ['whitelist', 'rule']) {
  test('does not turn an existing '+mode+' filter into a blacklist', () => {
    const config = {...input(), dns: {'fake-ip-filter-mode': mode, 'fake-ip-filter': ['+.custom.example']}};
    const out = plain(load()(config));
    assert.equal(out.dns['fake-ip-filter-mode'], mode);
    assert.deepEqual(out.dns['fake-ip-filter'], config.dns['fake-ip-filter']);
  });
}
test('provider inputs and empty subscriptions remain untouched', () => {
  const run = load();
  for (const config of [null, {}, {proxies: []}, {'proxy-providers': {remote: {type: 'http'}}},
    {...input(), 'proxy-providers': {remote: {type: 'http'}}}]) {
    const before = plain(config);
    assert.equal(run(config), config);
    assert.deepEqual(config, before);
  }
});

test('desktop merges protocol ports without losing sniffer options or modifying the subscription', () => {
  const options = {'skip-domain': ['+.local'], 'force-domain': ['+.example.org'],
    'skip-src-address': ['192.0.2.0/24'], 'skip-dst-address': ['198.51.100.0/24'],
    'port-whitelist': [80, 443], 'parse-pure-ip': false};
  for (const [httpPorts, expected] of [[[443], [80]], [['443'], [80]],
    [[80, '8080-8880'], [80, '8080-8880']], [[443, 8080], [443, 8080]]]) {
    const config = {...input(), sniffer: {...options, sniff: {
      HTTP: {ports: httpPorts, 'override-destination': false},
      tls: {ports: [8443]}, QUIC: {ports: ['443', 8443]}}}};
    const original = plain(config);
    const run = load();
    const out = plain(run(config));
    assert.deepEqual(out.sniffer, {...options, enable: true, sniff: {
      HTTP: {ports: expected, 'override-destination': false},
      tls: {ports: [8443, 443]}, QUIC: {ports: ['443', 8443]}}});
    assert.deepEqual(plain(run(out)).sniffer,out.sniffer);
    assert.deepEqual(config, original);
  }
});

test('desktop preserves legacy sniffing ports when adding the per-protocol map', () => {
  const sniffer = {sniffing: ['TLS'], 'port-whitelist': [8443]};
  assert.deepEqual(plain(load()({...input(), sniffer})).sniffer, {...sniffer, enable: true,
    sniff: {TLS: {ports: [8443, 443]}, HTTP: {ports: [80]}, QUIC: {ports: [443]}}});
});

test('only a fake-ip blacklist receives deduplicated Windows probe and STUN entries', () => {
  const entries = ['*.msftncsi.com', '*.msftconnecttest.com', 'stun.*.*', 'stun.*.*.*'];
  const run = load();
  for (const enhanced of ['fake-ip', 'redir-host']) {
    for (const mode of [undefined, 'blacklist', 'whitelist', 'rule']) {
      const eligible = enhanced === 'fake-ip' && (!mode || mode === 'blacklist');
      const existing = mode === 'rule' ? ['MATCH,fake-ip'] : ['+.office.example', entries[0]];
      const dns = {'enhanced-mode': enhanced, 'fake-ip-filter': existing};
      if (mode) dns['fake-ip-filter-mode'] = mode;
      const result = plain(run({...input(), dns})).dns;
      assert.equal(result['enhanced-mode'], enhanced);
      assert.deepEqual(result['fake-ip-filter'].filter(value => entries.includes(value)),
        eligible ? entries : existing.filter(value => entries.includes(value)));
      if (mode === 'whitelist' || mode === 'rule') assert.deepEqual(result['fake-ip-filter'], existing);
    }
  }
});
test('bad input fails without partially enabling new settings', () => {
  const config = input();config.proxies.push({...config.proxies[0]});
  const before = plain(config);
  assert.throws(() => load()(config), /重名/);
  assert.deepEqual(config, before);
});
test('reapplying the standalone script is idempotent', () => {
  const run = load();
  const once = plain(run(input()));
  assert.deepEqual(plain(run(plain(once))), once);
});
test('changes to one result do not leak into later subscriptions', () => {
  const run = load();
  const first = run(input());
  assert(first.tun, 'standalone script must supply nested TUN defaults');
  first.tun['dns-hijack'].push('tcp://192.0.2.1:53');
  first.dns['fake-ip-filter'].push('+.private.example');
  const second = plain(run(input()));
  assert.deepEqual(second.tun['dns-hijack'], ['any:53', 'tcp://any:53']);
  assert(!second.dns['fake-ip-filter'].includes('+.private.example'));
});

for (const [field, change] of [
  ['TUN address list', config => config.tun['route-exclude-address'].push('10.0.0.0/8')],
  ['domain DNS list', config => config.dns['nameserver-policy']['+.corp.example'].push('192.168.1.54')],
  ['node DNS policy', config => { config.dns['proxy-server-nameserver-policy']['other.example'] = ['192.168.1.54']; }],
]) {
  for (const direction of ['output to input', 'input to output']) {
    test('standalone isolates '+field+' changes from '+direction, () => {
      const config = {...input(), tun: {enable: false, 'route-exclude-address': ['192.168.0.0/16']},
        dns: {'nameserver-policy': {'+.corp.example': ['192.168.1.53']},
          'proxy-server-nameserver-policy': {'node.example': ['192.168.1.53']}}};
      const before = plain(config);
      const out = load()(config);
      const expected = plain(out);
      if (direction === 'output to input') {
        change(out);
        assert.deepEqual(config, before);
      } else {
        change(config);
        assert.deepEqual(plain(out), expected);
      }
    });
  }
}
