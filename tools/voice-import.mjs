// 把錄好的句子整理成遊戲用的檔：切掉頭尾空白、音量拉齊、壓小。
//   npm run voice:in -- <放錄音的資料夾>
import { execFile } from 'node:child_process';
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { promisify } from 'node:util';
import { takes } from './voice-lines.ts';

const run = promisify(execFile);
const OUT = join(import.meta.dirname, '..', 'src', 'audio', 'voices');
/** 混音台會再推大：這個音量在預設設定下，講話比音樂大聲一截 */
const LOUD_LUFS = -22;
const PEAK_DB = -3;
/** 比這個小聲算空白；開頭多留一點，氣音才不會被切掉 */
const TRIM = 'silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.04';

const from = process.argv[2];
if (!from) throw new Error('要給放錄音的資料夾');
mkdirSync(OUT, { recursive: true });
const known = new Set(takes.map((t) => t.id));
const jobs = readdirSync(from).filter((f) => ['.wav', '.mp3'].includes(extname(f))).map((f) => ({ file: join(from, f), id: basename(f, extname(f)) }));
for (const { id } of jobs) if (!known.has(id)) throw new Error(`${id} 對不到任何一句台詞`);

/** 句子很短，用整句量一次再推；動態調音量的那種模式會把字尾拉大聲 */
async function gainOf(file) {
    const { stderr } = await run('ffmpeg', ['-hide_banner', '-i', file, '-af', `${TRIM},apad=pad_dur=0.5,ebur128=framelog=quiet:peak=true`, '-f', 'null', '-']);
    const summary = stderr.slice(stderr.lastIndexOf('Summary:'));
    const loud = Number(/I:\s+(-?[\d.]+)/.exec(summary)[1]);
    if (!Number.isFinite(loud) || loud < -60) throw new Error(`${file} 沒有聲音`);
    return LOUD_LUFS - loud;
}
const total = jobs.length;
await Promise.all(Array.from({ length: 4 }, async () => {
    for (let job; (job = jobs.shift());) {
        const gain = await gainOf(job.file);
        const chain = [TRIM, 'areverse', TRIM, 'areverse', 'highpass=f=70', `volume=${gain.toFixed(1)}dB`, `alimiter=limit=${PEAK_DB}dB:level=false`, 'afade=t=in:d=0.01'].join(',');
        await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', job.file, '-af', chain, '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', join(OUT, `${job.id}.mp3`)]);
    }
}));
const size = readdirSync(OUT).filter((f) => f.endsWith('.mp3')).reduce((sum, f) => sum + statSync(join(OUT, f)).size, 0);
console.log(`收了 ${total} 句，資料夾共 ${(size / 1024).toFixed(0)} KB`);
