// Run against a local preview with Playwright installed. No account is needed.
const assert = require('node:assert/strict');
const pw = require('playwright');
const browserName = process.argv[2] || 'chromium';
const sizes = [[390,844],[412,915],[820,1180],[1366,850]];
const url = process.env.PINYIN_TEST_URL || 'http://127.0.0.1:3000/#hsk';

async function exercise(browser,width,height) {
  const touch = width<1100;
  const ctx = await browser.newContext({
    viewport:{width,height},hasTouch:touch,isMobile:touch&&browserName!=='firefox',
    reducedMotion:'reduce',serviceWorkers:'block'
  });
  try {
    const p=await ctx.newPage();
    p.setDefaultTimeout(30000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(url);
    await p.waitForFunction(()=>typeof fullDeck!=='undefined' && fullDeck.length===11000 && !!progressData);
    async function click(selector) {
      if(!touch)return p.click(selector);
      // WebKit may dispatch the compatibility click after touchend returns.
      await p.evaluate(sel=>{
        window.testClicked=false;
        document.querySelector(sel).addEventListener('click',()=>{window.testClicked=true;},{once:true});
      },selector);
      await p.tap(selector);
      await p.waitForFunction(()=>window.testClicked,null,{timeout:5000});
    }
    const tone=n=>click('#tones button:nth-child('+n+')');
    const type=text=>p.keyboard.type(text);
    const checkField=async expected=>{
      assert.deepEqual(await p.evaluate(()=>[entry===window.initialEntry,document.activeElement===entry,
        window.lostFocus,entry.value,raw]),[true,true,0,expected,expected]);
    };
    await p.evaluate(()=>{
      CARDS=[fullDeck.find(c=>c.hanzi==='你好'),fullDeck[0]];
      sessionMode='daily';start();
    });
    await click('#editor .entry');
    await p.evaluate(()=>{
      window.initialEntry=entry;
      window.lostFocus=0;
      entry.addEventListener('blur',()=>window.lostFocus++);
    });
    await type('ni');await tone(3);await checkField('');
    await type('hao');await checkField('hao');await tone(3);
    await checkField('');
    assert.deepEqual(await p.locator('#editor button').allTextContents(),['nǐ','hǎo']);
    await click('#editor button:first-child');await checkField('ni');
    await tone(2);await type('ma');await tone(5);await checkField('');
    assert.deepEqual(await p.locator('#editor button').allTextContents(),['ní','hǎo','ma']);
    await click('#back');await checkField('ma');
    await click('#clear');await type('lv');await checkField('lü');
    await click('#clear');await type('n');await click('#umlaut');await checkField('nü');
    await click('#clear');
    // IMEs may add syllable separators while the text is still marked.
    // Check both a composition with isComposing and one where it is absent.
    await p.evaluate(()=>{
      entry.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
      for(const text of ['b','b s','b s b','b s b d']){
        entry.value=text;
        entry.dispatchEvent(new InputEvent('input',{data:text,inputType:'insertCompositionText',
          isComposing:text!=='b s b',bubbles:true}));
        if(entry.value!==text)throw Error('Modified marked text');
      }
      entry.dispatchEvent(new CompositionEvent('compositionend',{data:entry.value,bubbles:true}));
    });
    await p.waitForFunction(()=>entry.value==='bsbd');
    await checkField('bsbd');
    await click('#clear');
    if(browserName==='chromium'){
      const c=await ctx.newCDPSession(p);
      const compose=text=>c.send('Input.imeSetComposition',{text,selectionStart:text.length,selectionEnd:text.length});
      for(const s of ['n','ni'])await compose(s);
      await tone(3);await checkField('');
      for(const s of ['b','b s','b s b','b s b d'])await compose(s);
      assert.equal(await p.evaluate(()=>raw),'bsbd');
      await click('#clear');await checkField('');
      for(const s of ['n','ni'])await compose(s);
      await tone(3);
      for(const s of ['h','ha','hao'])await compose(s);
      await tone(3);await checkField('');
      assert.deepEqual(await p.locator('#editor button').allTextContents(),['nǐ','hǎo']);
      await click('#clear');
    }
    await type('ni3hao3');await checkField('');
    await p.keyboard.press('Backspace');await checkField('hao');
    await tone(3);await checkField('');
    await click('#check');await p.waitForSelector('#result:visible');
    assert.equal(await p.innerText('#verdict'),'Correct!');
    assert.deepEqual(errors,[]);
    console.log(browserName,width+'x'+height,'OK');
  } finally {await ctx.close();}
}
(async()=>{
  const browser=await pw[browserName].launch(browserName==='chromium'&&process.env.CHROMIUM_PATH?
    {executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    for(const [w,h] of sizes)if(!process.argv[3]||Number(process.argv[3])===w)await exercise(browser,w,h);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
