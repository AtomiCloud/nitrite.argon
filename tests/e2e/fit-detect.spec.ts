import { expect, test } from '@playwright/test';
import { detect } from './fit-detect';

/**
 * The fit detector (fit-detect.ts) on small hand-made pages: what it must catch, and what it must leave alone. Runs on
 * the desktop project only (it sets its own 320px viewport and content; no app needed).
 */
test.describe('fit detector', () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'one project is enough');
    await page.setViewportSize({ width: 320, height: 600 });
  });

  const kinds = async (page: import('@playwright/test').Page, html: string, root: string | null = null) => {
    await page.setContent(
      `<!doctype html><html><head><style>body{margin:0;font:16px sans-serif}</style></head><body>${html}</body></html>`,
    );
    const issues = await page.evaluate(detect, root);
    if (issues.length) console.log(JSON.stringify(issues));
    return issues.map(i => i.kind);
  };

  test('catches text that wrapped inside a fixed-height box that hides its overflow (y)', async ({ page }) => {
    const k = await kinds(
      page,
      `<button style="width:100px;height:18px;overflow:hidden;padding:0;border:0">Two words that wrap</button>`,
    );
    expect(k).toContain('clipped');
  });

  test('catches a scroller wider than the box that hides it (every clipping ancestor counts)', async ({ page }) => {
    const k = await kinds(
      page,
      `<div style="width:70px;overflow:hidden"><div style="width:150px;overflow:auto"><button style="width:120px">Go</button></div></div>`,
    );
    expect(k).toContain('clipped');
  });

  test('catches a plain box that makes the page scroll sideways', async ({ page }) => {
    expect(await kinds(page, `<div style="width:600px;height:10px;background:red"></div>`)).toContain(
      'page-scrolls-sideways',
    );
  });

  test('catches centred text spilling out of its pill on both sides (the 跟随系统 case)', async ({ page }) => {
    const k = await kinds(
      page,
      `<div style="display:flex;width:200px"><button style="display:flex;justify-content:center;width:68px;padding:0 10px;white-space:nowrap">Follow system</button></div>`,
    );
    expect(k).toContain('text-spills');
  });

  test('catches an ellipsis with no title (the words are lost)', async ({ page }) => {
    const k = await kinds(
      page,
      `<p style="width:60px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">A long name nobody can read</p>`,
    );
    expect(k).toContain('text-overflow');
  });

  test('catches two buttons on top of each other, even when they cover each other exactly', async ({ page }) => {
    const k = await kinds(
      page,
      `<div style="position:relative;height:40px"><button style="position:absolute;inset:0;width:80px;height:30px">A</button><button style="position:absolute;inset:0;width:80px;height:30px">B</button></div>`,
    );
    expect(k).toContain('targets-overlap');
  });

  test('catches a fixed bar that runs off the bottom of the screen', async ({ page }) => {
    const k = await kinds(
      page,
      `<div style="position:fixed;left:0;right:0;top:560px;height:80px"><button style="height:78px">Pay</button></div>`,
    );
    expect(k).toContain('off-screen');
  });

  test('catches a control outside its dialog', async ({ page }) => {
    const k = await kinds(
      page,
      `<div role="dialog" style="width:200px;height:100px"><button style="width:260px">Keep my booking and wait</button></div>`,
      '[role="dialog"]',
    );
    expect(k).toContain('outside-panel');
  });

  test('leaves alone: an ellipsis with a title, near the right edge', async ({ page }) => {
    const k = await kinds(
      page,
      `<p title="A long name everyone can hover" style="margin-left:238px;width:60px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">A long name everyone can hover</p>`,
    );
    expect(k).toEqual([]);
  });

  test('leaves alone: a long list scrolling inside a dialog, a carousel scrolling sideways', async ({ page }) => {
    const rows = Array.from({ length: 30 }, (_, i) => `<button style="display:block">Row ${i}</button>`).join('');
    const cards = Array.from({ length: 8 }, (_, i) => `<button style="flex:none;width:120px">Card ${i}</button>`).join(
      '',
    );
    expect(
      await kinds(
        page,
        `<div role="dialog" style="width:280px;height:200px;overflow:auto">${rows}</div><div style="display:flex;gap:8px;overflow-x:auto;width:300px">${cards}</div>`,
      ),
    ).toEqual([]);
  });

  test('leaves alone: a control inside its label, text wrapping in a box that grows', async ({ page }) => {
    expect(
      await kinds(
        page,
        `<label style="display:flex;gap:8px"><input type="checkbox"> I agree to the terms</label><button style="width:100px">Two words that wrap</button>`,
      ),
    ).toEqual([]);
  });

  test('a card that is one big link: a control raised above it is fine, one that is not is an overlap', async ({
    page,
  }) => {
    // the button sits 40px BELOW the link's own box: only the ::after over the whole card covers it
    const card = (raised: string) =>
      `<style>.card{position:relative;width:300px;padding:8px}.card a::after{content:"";position:absolute;inset:0}</style><div class="card"><a href="#" style="display:block;width:280px;height:40px">Booking</a><div style="${raised}margin-top:40px;text-align:right"><button style="width:44px;height:44px">Eye</button></div></div>`;
    expect(await kinds(page, card('position:relative;z-index:1;'))).toEqual([]);
    expect(await kinds(page, card(''))).toContain('targets-overlap');
  });

  test('catches a box that is cut by a parent that hides its overflow, even with no text', async ({ page }) => {
    const k = await kinds(
      page,
      `<div style="width:70px;overflow:hidden"><div style="width:150px;height:20px;background:#ccc"></div></div>`,
    );
    expect(k).toContain('clipped');
  });

  test('leaves alone: artwork marked to bleed out of its frame', async ({ page }) => {
    const k = await kinds(
      page,
      `<div style="width:70px;overflow:hidden"><div data-fit-ignore style="width:150px;height:20px;background:#ccc"></div></div>`,
    );
    expect(k).toEqual([]);
  });

  test('leaves alone: a tilted round avatar filled by its fallback', async ({ page }) => {
    const k = await kinds(
      page,
      `<span style="display:flex;width:96px;height:96px;overflow:hidden;border-radius:50%;border:3px solid gold;rotate:-3deg;margin:20px"><span style="display:flex;width:100%;height:100%;background:#fc0;align-items:center;justify-content:center">MT</span></span>`,
    );
    expect(k).toEqual([]);
  });

  test('catches a fixed icon button that runs off the bottom of the screen', async ({ page }) => {
    const k = await kinds(
      page,
      `<button aria-label="Help" style="position:fixed;right:8px;top:580px;width:44px;height:44px"><svg width="20" height="20"></svg></button>`,
    );
    expect(k).toContain('off-screen');
  });

  test('catches a button centred in a scroller narrower than it (its start cannot be scrolled to)', async ({
    page,
  }) => {
    const k = await kinds(
      page,
      `<div style="display:flex;justify-content:center;width:72px;overflow-x:auto"><button style="flex:none;width:180px">Go</button></div>`,
    );
    expect(k).toContain('clipped');
  });

  test('catches an ellipsis whose only title belongs to something else', async ({ page }) => {
    const k = await kinds(
      page,
      `<div title="unrelated"><p style="width:60px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">A long name nobody can read</p></div>`,
    );
    expect(k).toContain('text-overflow');
  });

  test('leaves alone: content under a fixed tab bar, hidden and closed things', async ({ page }) => {
    expect(
      await kinds(
        page,
        `<button style="margin-top:560px">Under the bar</button><nav style="position:fixed;bottom:0;left:0;right:0;height:50px"><a href="#">Home</a></nav>
         <details><summary>More</summary><div style="width:900px">hidden while closed</div></details>
         <span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">screen reader words that are long</span>`,
      ),
    ).toEqual([]);
  });
});
