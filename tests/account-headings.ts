import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// No app server, account requests, production data, or browser network access.
// Chromium is optional outside the sandbox; use CHROMIUM_BIN for another location.
const chromium = process.env.CHROMIUM_BIN ?? '/usr/bin/chromium';
const directory = mkdtempSync(path.join(tmpdir(), 'careeros-account-heading-'));
try {
  const globalCss = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const accountCss = readFileSync(new URL('../src/account/account.css', import.meta.url), 'utf8');
  const file = path.join(directory, 'heading.html');
  const fixture = `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>${globalCss}\n${accountCss}</style></head><body><main class="ca-entry"><div class="ca-entry-grid"><section class="ca-editorial"><h1>Ambition, meet<br><em>direction.</em></h1></section><section class="ca-auth-side"><div class="ca-auth-content"><div class="ca-auth-heading"><h2>Welcome <em>back.</em></h2></div></div></section></div></main><script>
const pair = selector => { const heading=document.querySelector(selector), emphasis=heading.querySelector('em'); const a=getComputedStyle(heading),b=getComputedStyle(emphasis); return {size:a.fontSize,emSize:b.fontSize,line:a.lineHeight,emLine:b.lineHeight,headingRight:heading.getBoundingClientRect().right,emRight:emphasis.getBoundingClientRect().right}; };
parent.document.getElementById('metrics').textContent=JSON.stringify({width:innerWidth,scroll:document.documentElement.scrollWidth,h1:pair('.ca-editorial h1'),h2:pair('.ca-auth-heading h2')});
</script></body></html>`;
  for (const width of [320, 390, 768, 1440]) {
    // Headless Chromium has a 500px outer-window minimum. A same-origin iframe
    // supplies an exact CSS viewport below that minimum without another dependency.
    writeFileSync(file, `<!doctype html><html><body><pre id="metrics"></pre><iframe style="width:${width}px;height:900px;border:0" srcdoc="${fixture.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}"></iframe></body></html>`);
    const output = execFileSync(chromium, ['--headless', '--no-sandbox', '--disable-gpu', '--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND', `--window-size=${width},900`, '--virtual-time-budget=1000', '--dump-dom', pathToFileURL(file).href], { encoding: 'utf8', timeout: 20000, maxBuffer: 5_000_000, stdio: ['ignore', 'pipe', 'ignore'] });
    const match = /<pre id="metrics">([^<]+)<\/pre>/.exec(output); assert(match, 'Chromium emitted computed CSS metrics');
    const metrics = JSON.parse(match[1]);
    assert.equal(metrics.width, width, 'Exact target CSS viewport');
    for (const heading of [metrics.h1, metrics.h2]) {
      assert.equal(heading.emSize, heading.size, `Heading emphasis inherits size at ${width}px`);
      assert.equal(heading.emLine, heading.line, `Heading emphasis inherits line-height at ${width}px`);
      assert(heading.emRight <= metrics.width + 1, `Heading emphasis stays within viewport at ${width}px`);
    }
    assert(metrics.scroll <= metrics.width + 1, `No horizontal mobile overflow at ${width}px`);
    console.log(`PASS: account heading hierarchy at viewport ${metrics.width}px: h1 ${metrics.h1.size}, h2 ${metrics.h2.size}; inherited emphasis and no horizontal overflow.`);
  }
} finally { rmSync(directory, { recursive: true, force: true }); }
