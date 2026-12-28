// The README's pictures (assets/readme/) and the two link-preview cards, drawn from the app itself:
// every phone and screen in them is the real app in an iframe with a demo lifter loaded, and every
// Peek is drawn by the app's own rig, so when either changes a rerun brings the pictures up to date.
//
// Needs the dev server running (cd frontend && npm run dev), playwright, ffmpeg with libwebp, and
// the fonts, none of which the repo depends on:
//   cd /some/scratch && npm i playwright @fontsource-variable/{geist,geist-mono,inter}
//   SCRATCH=/some/scratch node scripts/make-readme-images.mjs [name ...]
// Names: hero peek screens demo card clip. None means all. "card" is both 1280x640 previews.
import { createRequire } from 'node:module'
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { EX, eyeOutline } from '../frontend/src/lib/orb-rig.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'assets', 'readme')
const scratch = process.env.SCRATCH || root
const require = createRequire(join(scratch, 'x.js'))
const { chromium } = require('playwright')
const APP = process.env.APP || 'http://127.0.0.1:5173'
const NOW = Date.UTC(2026, 10, 11, 17, 30)      // a Wednesday evening, so the busy lifter has Pull to do

const INK = '#121211', BONE = '#f1f0ec', GREEN = '#1db36b'
const font = (family, pkg) => `@font-face{font-family:'${family}';font-weight:100 900;src:url(data:font/woff2;base64,${
  readFileSync(join(scratch, `node_modules/@fontsource-variable/${pkg}/files/${pkg}-latin-wght-normal.woff2`)).toString('base64')})}`
const GEIST = font('Geist', 'geist'), MONO = font('Geist Mono', 'geist-mono'), INTER = font('Inter', 'inter')

const ball = (face, size, style = '', body = INK, eyes = BONE) => {
  const e = EX[face]
  const d = [-1, 1].map(s => 'M' + eyeOutline(e[s < 0 ? 'l' : 'r'], s, e.sp, e.h).map(p => p.map(v => (v * 100).toFixed(2)).join(' ')).join('L') + 'Z').join('')
  return `<svg class="ball" viewBox="-100 -100 200 200" width="${size}" height="${size}" style="${style}"><circle r="100" fill="${body}"/><path d="${d}" fill="${eyes}"/></svg>`
}
// `scene` is a demo lifter; the frame's name is how the init script below knows which to load
const app = (scene, path, h = 844) => `<iframe name="scene:${scene}" src="/index.html${path}" width="390" height="${h}"></iframe>`
const phone = (scene, path, scale, style) => `<div class="phone" style="${style};transform:scale(${scale})"><div>${app(scene, path)}<b>18:30</b><i></i></div></div>`

const css = `${GEIST}${MONO}*{box-sizing:border-box;margin:0}body{font-family:Geist;color:${INK};letter-spacing:-.02em;-webkit-font-smoothing:antialiased}
#p{position:relative;overflow:hidden}h1,h2{font-weight:700;letter-spacing:-.045em;line-height:1}p{line-height:1.35}iframe{border:0;display:block;background:#f3f2ee}.ball{position:absolute;display:block}
.phone{position:absolute;width:414px;padding:12px;background:${INK};border-radius:62px;transform-origin:0 0}.phone>div{position:relative;border-radius:50px;overflow:hidden;height:844px}
.phone b{position:absolute;left:44px;top:17px;color:${INK};font:600 17px Geist}.phone i{position:absolute;left:133px;top:12px;width:124px;height:36px;border-radius:20px;background:#000}`

const headline = 'The gym tracker<br>that tells you<br>what to do next.'
const hero = r => `<div id="p" style="width:1280px;height:640px;background:${GREEN};border-radius:${r}px">
  <h1 style="position:absolute;left:64px;top:150px;font-size:84px">${headline}</h1>
  <p style="position:absolute;left:68px;top:432px;font-size:28px;width:560px;text-wrap:balance;font-weight:500">Log your sets. Peek says what’s working, what’s stuck and what to change.</p>
  <b style="position:absolute;left:68px;top:64px;font-size:34px;letter-spacing:-.04em">Peek</b>
  ${ball('neutral', 540, 'left:726px;top:34px')}
  ${phone('busy', '#/stats', .86, `left:826px;top:318px;box-shadow:0 0 0 14px ${GREEN}`)}
</div>`

const VERDICTS = [
  ['Progressing', GREEN, 'joyful-wide', 'Stronger than last month. Do it again.'],
  ['Holding', '#d9d7cf', 'neutral', 'Holding steady. Not worse, not better.'],
  ['Slipping', '#ffc14d', 'uneasy-left', 'You’re slipping. Let’s fix it today.'],
  ['Stalled', '#ff9450', 'skeptical-right', 'Stuck. Change something: reps, rest or sleep.'],
  ['Away', '#ff6257', 'angry-left', 'It’s been 12 days. I’ve been counting.']
]
const peek = `<div id="p" style="width:1280px;display:grid;grid-template-columns:repeat(3,1fr);gap:16px">
  <div class="v" style="background:${INK};color:${BONE}"><h1 style="font-size:88px">Meet<br>Peek.</h1><p style="position:absolute;left:32px;right:32px;bottom:32px;font-size:25px;font-weight:500">It reads your last four weeks and gives you one of five verdicts.</p></div>
  ${VERDICTS.map(([name, bg, face, line]) => `<div class="v" style="background:${bg}"><small>${name}</small><h2>${line}</h2>${ball(face, 276, 'left:70px;top:206px')}</div>`).join('')}
</div><style>.v{position:relative;height:440px;border-radius:32px;overflow:hidden;padding:32px}.v small{display:block;font-size:22px;font-weight:600;opacity:.72;margin-bottom:10px}.v h2{font-size:33px;line-height:1.08;letter-spacing:-.035em}</style>`

// Four questions, each answered by the part of the app that answers it, big enough to read here
const SCREENS = [
  ['Am I getting stronger?', 'busy', '#/home', '.pk-coachtop'],
  ['What do I change this week?', 'busy', '#/stats', '.sx-lift'],
  ['What weight do I try next?', 'progressing', '#/exercise/0025', '.dt-coach'],
  ['What did I lift last time?', 'workout', '#/workout', '.pk-ex-h']
]
const screens = `<div id="p" style="width:1280px;display:grid;grid-template-columns:repeat(2,1fr);gap:16px">
  ${SCREENS.map(([q, scene, path, at]) => `<div class="s"><h2>${q}</h2><div class="win" data-at="${at}">${app(scene, path, 1700)}</div></div>`).join('')}
</div><style>.s{position:relative;height:560px;border-radius:32px;overflow:hidden;background:#f3f2ee}.s h2{position:absolute;left:36px;top:36px;font-size:42px;z-index:1}.win{position:absolute;left:0;right:0;top:112px;bottom:0;overflow:hidden}.win iframe{transform-origin:0 0;position:absolute;left:0;top:0}</style>`

const demo = `<div id="p" style="width:1280px;height:420px;background:${GREEN};border-radius:32px">
  <h1 style="position:absolute;left:56px;top:56px;font-size:76px">Try it in<br>your browser.</h1>
  <p style="position:absolute;left:60px;top:226px;font-size:26px;font-weight:500">Pick a lifter. No sign-up, nothing to install.</p>
  <span style="position:absolute;left:58px;top:300px;background:${INK};color:${BONE};border-radius:99px;padding:18px 32px;font-size:26px;font-weight:600">Open the live demo →</span>
  ${['joyful-wide', 'neutral', 'uneasy-left', 'skeptical-right', 'angry-left'].map((face, i) => ball(face, 176, `left:${i < 3 ? 664 + i * 190 : 759 + (i - 3) * 190}px;top:${i < 3 ? 40 : 204}px`)).join('')}
</div>`

const CLIP = { k: .79, x: 836, y: 17 }
const STEPS = [['Home says how it’s going', 0], ['Stats says what to change', 2.6], ['One tap changes it', 5.2]]
const clip = `<div id="p" style="width:1280px;height:720px;background:${INK};color:${BONE};border-radius:32px">
  ${STEPS.map(([s], i) => `<h1 class="st" style="position:absolute;left:72px;top:${220 + i * 112}px;font-size:54px;white-space:nowrap">${s}</h1>`).join('')}
  ${phone('busy', '#/home', CLIP.k, `left:${CLIP.x}px;top:${CLIP.y}px;background:#2b2b29`)}<div id="tap"></div>
</div><style>#tap{position:absolute;left:-28px;top:-28px;width:56px;height:56px;border-radius:50%;background:rgba(18,18,17,.28);border:2px solid rgba(255,255,255,.75);opacity:0}</style>`

const b = await chromium.launch({ args: ['--force-color-profile=srgb', '--disable-lcd-text'] })
async function open(html, scale, settle = 3600) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 1300 }, deviceScaleFactor: scale, locale: 'en-GB', timezoneId: 'Europe/Madrid', hasTouch: true, serviceWorkers: 'block' })
  const pre = await ctx.newPage()
  await pre.goto(APP + '/manifest.json')
  const states = await pre.evaluate(async now => {
    const { SCENARIOS } = await import('/src/device/scenarios.js')
    return Object.fromEntries(Object.entries(SCENARIOS).map(([k, s]) => [k, JSON.stringify({ ...s.state(new Date(now)), lang: 'en', appearance: 'light', sound: false })]))
  }, NOW)
  await pre.close()
  await ctx.addInitScript(({ states, fonts }) => {
    if (!window.name.startsWith('scene:')) return
    // Math.random is seeded so a rerun picks the same faces and lines. Frames share one
    // localStorage, so each app gets its own copy in memory instead of the last one written.
    let x = 7; Math.random = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648 }
    const m = new Map([['gym_guest', '1'], ['gym_state_v1', states[window.name.slice(6)]]])
    Object.defineProperty(window, 'localStorage', { value: { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), clear: () => m.clear(), key: i => [...m.keys()][i] ?? null, get length() { return m.size } } })
    document.addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style')
      s.textContent = fonts + ':root{--sat:50px!important;--sab:20px!important}:root[data-skin="peek"]{--font:Inter!important;--mono:"Geist Mono"!important}::-webkit-scrollbar{display:none}'
      document.head.append(s)
    })
  }, { states, fonts: INTER + MONO })
  const p = await ctx.newPage()
  p.on('pageerror', e => { console.error('page error:', e.message); process.exitCode = 1 })
  await p.clock.install({ time: NOW - 60000 }); await p.clock.pauseAt(NOW)
  await p.route('**/__readme', r => r.fulfill({ contentType: 'text/html', body: `<!doctype html><meta charset="utf-8"><style>${css}</style>${html}` }))
  await p.goto(APP + '/__readme')
  for (let i = 0; i < 40; i++) { await p.clock.runFor(settle / 40); await new Promise(r => setTimeout(r, 25)) }
  await p.evaluate(() => document.fonts.ready)
  return p
}
const shot = (p, file) => p.locator('#p').screenshot({ path: file, omitBackground: true }).then(() => { console.log(file); return p.context().close() })

const MAKE = {
  hero: async () => shot(await open(hero(32), 2), join(out, 'hero.png')),
  card: async () => {
    const og = join(root, 'frontend/public/og.png')
    await shot(await open(hero(0), 1), og)
    copyFileSync(og, join(root, 'assets/social-preview.png'))
  },
  peek: async () => shot(await open(peek, 2), join(out, 'peek.png')),
  demo: async () => shot(await open(demo, 2), join(out, 'demo.png')),
  screens: async () => {
    const p = await open(screens, 2)
    // put each frame where the piece named in data-at starts, scaled to the cell's width
    for (const w of await p.$$('.win')) await w.evaluate(w => {
      const f = w.firstElementChild, d = f.contentDocument, k = 632 / 390
      d.head.insertAdjacentHTML('beforeend', '<style>#tabbar,.bar-fade,.pk-dock{display:none!important}.sx-head{visibility:hidden}</style>')
      const e = d.querySelector(w.dataset.at)
      if (!e) throw new Error('not in the app: ' + w.dataset.at)
      f.style.transform = `translateY(${(14 - e.getBoundingClientRect().top) * k}px) scale(${k})`
    })
    await shot(p, join(out, 'screens.png'))
  },
  clip: async () => {
    const p = await open(clip, 1.5), FPS = 15, T = 10.4
    const dir = join(tmpdir(), 'peek-readme-clip'); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir)
    const f = () => p.frames().find(f => f.name().startsWith('scene:'))
    const acts = [[2.6, '[data-tour="tab-stats"]'], [5.6, '.sx-lift .btn'], [7.9, '.sx-act:not(.done) .btn']].map(([t, sel]) => ({ t, sel }))
    for (let i = 0; i < T * FPS; i++) {
      const t = i / FPS
      for (const a of acts) {
        if (!a.at && t >= a.t - .5) {
          a.at = await f().evaluate(sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }, a.sel)
          if (!a.at) throw new Error('nothing to tap: ' + a.sel)
        }
        if (!a.done && t >= a.t) { a.done = 1; await f().evaluate(sel => document.querySelector(sel).click(), a.sel) }
      }
      const a = acts.find(a => t > a.t - .5 && t < a.t + .35), step = STEPS.findLastIndex(s => t >= s[1])
      await p.evaluate(({ a, t, step, c }) => {
        document.querySelectorAll('.st').forEach((e, i) => { e.style.opacity = i === step ? 1 : .28 })
        const tap = document.getElementById('tap')
        tap.style.opacity = a ? Math.min(1, (t - a.t + .5) * 5, (a.t + .35 - t) * 5) : 0
        if (a) tap.style.transform = `translate(${c.x + (12 + a.at[0]) * c.k}px,${c.y + (12 + a.at[1]) * c.k}px) scale(${t >= a.t && t < a.t + .15 ? .8 : 1})`
      }, { a, t, step, c: CLIP })
      await p.locator('#p').screenshot({ path: join(dir, String(i).padStart(3, '0') + '.png'), omitBackground: true })
      await p.clock.runFor(Math.round(1000 / FPS))
    }
    await p.context().close()
    const file = join(out, 'see-it-work.webp')
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, '%03d.png'), '-c:v', 'libwebp_anim', '-quality', '82', '-loop', '0', '-pix_fmt', 'yuva420p', file])
    rmSync(dir, { recursive: true, force: true })
    console.log(file)
  }
}
const want = process.argv.slice(2)
await Promise.all((want.length ? want : Object.keys(MAKE)).map(n => MAKE[n]()))
await b.close()
