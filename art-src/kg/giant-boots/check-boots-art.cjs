// Проверка след интеграцията на фона, постелките и пейката (BOOTS-FINAL-ART.md).
// Употреба: стартиран dev сървър (npx vite --port 5399 --strictPort), после
//   node art-src/kg/giant-boots/check-boots-art.cjs [папка-за-снимки]
// Проверява на 9 екрана: кои слоеве са рисувани и дали са заредени; че векторната кула е скрита при рисуван фон;
// че кутиите на героите, постелките, пейката и полето с указанието са същите като при измерването
// преди интеграцията (подредбата не е променена); без хоризонтално превъртане; финалът се достига.
const { chromium } = require('playwright')
const fs = require('fs')
const URL = 'http://localhost:5399/?park=kindergarten'
const OUT = process.argv[2] || 'boots-art-check'
// Кутии [x, y, ширина, височина] в CSS px, измерени преди интеграцията (commit f9e0abe).
const REF = {"390x844":{"task":[9,63,373,188],"heroG":[9,257,219,421],"heroD":[235,257,146,421],"matBgG":[9,608,219,71],"matBgD":[250,608,117,71],"benchArt":[9,814,373,20]},"360x740":{"task":[8,63,344,208],"heroG":[8,276,202,300],"heroD":[217,276,135,300],"matBgG":[8,506,202,71],"matBgD":[231,506,108,71],"benchArt":[8,712,344,18]},"412x915":{"task":[9,63,394,194],"heroG":[9,264,231,485],"heroD":[249,264,154,485],"matBgG":[9,678,231,71],"matBgD":[264,678,123,71],"benchArt":[9,883,394,21]},"844x390":{"task":[7,63,830,105],"heroG":[7,172,298,211],"heroD":[622,172,215,211],"matBgG":[7,352,298,31],"matBgD":[644,352,172,31],"benchArt":[309,363,309,20]},"740x360":{"task":[6,63,727,101],"heroG":[6,168,245,186],"heroD":[557,168,176,186],"matBgG":[6,325,245,29],"matBgD":[575,325,141,29],"benchArt":[256,335,298,18]},"768x1024":{"task":[17,96,734,279],"heroG":[17,386,431,440],"heroD":[464,386,287,440],"matBgG":[17,751,431,75],"matBgD":[492,751,230,75],"benchArt":[139,964,490,39]},"1024x768":{"task":[20,96,983,168],"heroG":[20,272,323,482],"heroD":[758,272,246,482],"matBgG":[20,680,323,75],"matBgD":[782,680,197,75],"benchArt":[358,715,384,39]},"1280x800":{"task":[21,100,1237,175],"heroG":[21,283,408,502],"heroD":[948,283,311,502],"matBgG":[21,708,408,78],"matBgD":[979,708,249,78],"benchArt":[446,745,486,41]},"1920x1080":{"task":[29,134,1862,236],"heroG":[29,383,616,678],"heroD":[1422,383,469,678],"matBgG":[29,956,616,105],"matBgD":[1469,956,376,105],"benchArt":[689,1006,689,55]}}
const SEL = { task: '.kg-boots__task', heroG: '.kg-boots__hero--giant', heroD: '.kg-boots__hero--dwarf',
  matBgG: '.kg-boots__hero--giant .kg-boots__mat-bg', matBgD: '.kg-boots__hero--dwarf .kg-boots__mat-bg', benchArt: '.kg-boots__bench-art' }
const wait = (p, ms) => p.waitForTimeout(ms)
async function until(fn, ms = 6000) { for (let t = 0; t < ms / 100; t++) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 100)) } return false }
;(async () => {
  fs.mkdirSync(OUT, { recursive: true })
  const b = await chromium.launch(); const problems = []
  for (const key of Object.keys(REF)) {
    const [w, h] = key.split('x').map(Number)
    const c = await b.newContext({ viewport: { width: w, height: h } }); const p = await c.newPage()
    await p.goto(URL); await wait(p, 500)
    const g = p.locator('[data-group="1"]'); if (await g.count()) { await g.click(); await wait(p, 250) }
    await p.locator('.kg-spot[data-attraction="giants-tower"]').click(); await wait(p, 300)
    await p.locator('[data-activity="giant-boots"]').click(); await wait(p, 1200)
    const r = await p.evaluate((SEL) => {
      const rr = (e) => { const x = e.getBoundingClientRect(); return [Math.round(x.x), Math.round(x.y), Math.round(x.width), Math.round(x.height)] }
      const boxes = {}; for (const [k, s] of Object.entries(SEL)) { const e = document.querySelector(s); boxes[k] = e ? rr(e) : null }
      const img = (s) => { const e = document.querySelector(s); return e ? (e.tagName === 'IMG' ? (e.complete && e.naturalWidth > 0 ? 'рисуван' : 'НЕЗАРЕДЕН') : 'векторен') : 'липсва' }
      const tower = document.querySelector('.kg-boots__tower')
      return { boxes, bg: img('.kg-boots__bg') === 'липсва' ? 'векторен' : img('.kg-boots__bg'), mat: img('.kg-boots__mat-bg'), shelf: img('.kg-boots__bench-art'),
        tower: tower ? getComputedStyle(tower).display !== 'none' && getComputedStyle(tower).visibility !== 'hidden' : false,
        hscroll: document.documentElement.scrollWidth > innerWidth + 1 }
    }, SEL)
    for (const [k, ref] of Object.entries(REF[key])) {
      const got = r.boxes[k]
      if (!got || got.some((v, i) => Math.abs(v - ref[i]) > 1)) problems.push(`${key}: ${k} е ${JSON.stringify(got)}, преди ${JSON.stringify(ref)}`)
    }
    for (const k of ['bg', 'mat', 'shelf']) if (r[k] === 'НЕЗАРЕДЕН') problems.push(`${key}: ${k} е в манифеста, но не се зарежда`)
    if (r.bg === 'рисуван' && r.tower) problems.push(`${key}: векторната кула се вижда върху рисувания фон`)
    if (r.hscroll) problems.push(`${key}: хоризонтално превъртане`)
    await p.screenshot({ path: `${OUT}/play-${key}.png` })
    // финал
    const root = () => p.locator('[data-task][data-phase]').first()
    for (let n = 0; n < 12 && !(await p.locator('.kg-done').count()); n++) {
      const t = JSON.parse(await root().getAttribute('data-task'))
      for (const it of t.items) {
        await until(async () => (await p.locator(`button[data-item="${it.id}"]`).count()) > 0)
        await p.locator(`button[data-item="${it.id}"]`).click(); await wait(p, 150)
        await p.locator(`[data-hero="${it.size === 'big' ? 'giant' : 'dwarf'}"] .kg-boots__hero-btn`).click(); await wait(p, 350)
      }
      await until(async () => (await p.locator('.kg-boots__next .kg-round-btn--next').count()) > 0 || (await p.locator('.kg-done').count()) > 0)
      await wait(p, 300)
      if (await p.locator('.kg-boots__next .kg-round-btn--next').count()) await p.locator('.kg-boots__next .kg-round-btn--next').click()
      await wait(p, 500)
    }
    if (!(await p.locator('.kg-done').count())) problems.push(`${key}: финалът не се достига`)
    await wait(p, 900); await p.screenshot({ path: `${OUT}/finale-${key}.png` })
    console.log(`${key}: фон ${r.bg}, постелки ${r.mat}, пейка ${r.shelf}, векторна кула ${r.tower ? 'видима' : 'скрита'}`)
    await c.close()
  }
  await b.close()
  console.log(problems.length ? 'ПРОБЛЕМИ:\n' + problems.join('\n') : 'PASS: подредбата е непроменена на 9 екрана')
  process.exitCode = problems.length ? 1 : 0
})()
