// Run the real offline DSP graph in a browser for each bank entry.
// The page is an empty in-memory fixture. No outside microphone, network or files.
import { existsSync } from 'node:fs';
import { build } from 'esbuild';
import { chromium, webkit } from '@playwright/test';
import { rigAudio } from '../../server/school/rig-source';
import { guitars, type Guitar } from '../../src/music/rig';
import { palette } from '../../src/school/tones/bank';
const safari = process.argv.includes('--webkit');
const browser = await (safari ? webkit : chromium).launch(
  safari
    ? {}
    : {
        executablePath:
          process.env.CHROMIUM_PATH ||
          [
            '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          ].find(existsSync),
      },
);
try {
  const script = await build({
    stdin: {
      contents: `
  import { palette, encode, makeChannel } from './src/school/tones/bank'
  import { renderRig } from './src/music/rig-dsp'
  import { compare, tail } from './src/music/rig-signal'
  window.verify=async (files)=>{
    const ctx=new OfflineAudioContext(1,1,44100);
    const sources={};
    for(const [name,f] of Object.entries(files)){
      const bytes=Uint8Array.from(atob(f),s=>s.charCodeAt(0));
      sources[name]=await ctx.decodeAudioData(bytes.buffer);
    }
    const signatures=new Map();
    for (const t of palette) {
      const {guitar,rig}=makeChannel(t);
      const src=sources[guitar], id=encode(t);
      const out=await renderRig(src,rig,src.length+Math.round(src.sampleRate*tail(rig)));
      const {level}=out;
      const scale=compare(level,level,true).A;
      if(!(level.rms>1e-5 && level.peak*scale<=.821))throw Error('Уровень '+id);
      const mono=out.buffer.getChannelData(0);
      let sum=0, energy=0;
      for(let i=0;i<mono.length;i+=31){
        const x=Math.round(mono[i]*scale*32767);
        sum=Math.imul(sum ^ x,16777619);
        energy+=x*x;
      }
      const signature=sum+'_'+energy;
      if(signatures.has(signature))throw Error('Повтор формы '+id+' / '+signatures.get(signature));
      signatures.set(signature,id);
    }
    return signatures.size;
  };
 `,
      resolveDir: process.cwd(),
    },
    write: false,
    platform: 'browser',
    bundle: true,
    format: 'iife',
    target: 'es2022',
  });
  const page = await browser.newPage();
  await page.addScriptTag({ content: script.outputFiles[0].text });
  for (const phrase of [1, 2, 3]) {
    const files = Object.fromEntries(
      (Object.keys(guitars) as Guitar[]).map((g) => [g, rigAudio(g, phrase).toString('base64')]),
    );
    const n = await page.evaluate(
      (data) => (window as unknown as { verify: (v: Record<string, string>) => Promise<number> }).verify(data),
      files,
    );
    if (n !== palette.length) throw Error('Количество тембров');
    console.log(browser.browserType().name(), '· фраза', phrase, '· разных сигналов после выравнивания', n);
  }
} finally {
  await browser.close();
}
