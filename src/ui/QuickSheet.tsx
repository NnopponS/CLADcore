import { visuals } from '../data';
import { ARRAY_FNS, DAQMX_ORDER, MECH, mechTrace, type ArrayIn, type Mech } from '../logic/lab';
import type { Text } from '../types';
import { Picture } from './Picture';

type Lang = keyof Text;
const A = [5, 2, 9, 1];

/** What each array function does in plain words, the inputs of its worked example, and what goes wrong. The result is computed. */
const ARRAY_HELP: Record<string, { with: string; x: Partial<ArrayIn>; say: Text; trap: Text }> = {
  'Array Size': {
    with: '', x: {},
    say: { en: 'Counts the elements.', th: 'นับว่ามีกี่ตัว' },
    trap: { en: 'A 2D array gives an array [rows, columns], not one number.', th: 'ถ้าเป็น 2D array จะได้ array [แถว, คอลัมน์] ไม่ใช่เลขตัวเดียว' },
  },
  'Index Array': {
    with: 'index 2', x: { index: 2 },
    say: { en: 'Picks one element. Counting starts at 0, so index 2 is the third one.', th: 'หยิบออกมาหนึ่งตัว นับเริ่มที่ 0 ดังนั้น index 2 คือตัวที่สาม' },
    trap: { en: 'An index past the end gives the default value 0 and no error.', th: 'index เกินท้าย array ได้ค่า default คือ 0 โดยไม่มี error เตือน' },
  },
  'Replace Array Subset': {
    with: 'index 1, new element 7', x: { index: 1, value: 7 },
    say: { en: 'Overwrites an element in place.', th: 'เขียนทับตัวเดิมที่ตำแหน่งนั้น จำนวนตัวเท่าเดิม' },
    trap: { en: 'An index past the end changes nothing. The size never changes.', th: 'index เกินท้าย array จะไม่มีอะไรเปลี่ยน และขนาดไม่มีวันโตขึ้น' },
  },
  'Insert Into Array': {
    with: 'index 1, new element 7', x: { index: 1, value: 7 },
    say: { en: 'Squeezes a new element in; the rest move right.', th: 'แทรกตัวใหม่เข้าไป ตัวที่เหลือเลื่อนไปทางขวา array ยาวขึ้น' },
    trap: { en: 'Index = size adds at the end. A larger index changes nothing.', th: 'index เท่ากับขนาด array คือต่อท้าย ถ้ามากกว่านั้นจะไม่มีอะไรเปลี่ยน' },
  },
  'Delete From Array': {
    with: 'index 1, length 2', x: { index: 1, length: 2 },
    say: { en: 'Cuts elements out and hands you both pieces.', th: 'ตัดบางตัวออก แล้วให้ output สองอัน คือส่วนที่เหลือและส่วนที่ถูกตัด' },
    trap: { en: 'Read which output the wire comes from: what is left, or what was removed.', th: 'ดูให้ดีว่า wire ออกจาก output ไหน: ที่เหลืออยู่ หรือที่ถูกตัดออก' },
  },
  'Initialize Array': {
    with: 'element 7, dimension size 3', x: { value: 7, length: 3 },
    say: { en: 'Makes a new array filled with the same value.', th: 'สร้าง array ใหม่ที่ทุกตัวมีค่าเดียวกัน ใช้จองที่ไว้ก่อนเข้า loop' },
    trap: { en: 'Dimension size 0 gives an empty array.', th: 'dimension size เป็น 0 จะได้ array ว่าง' },
  },
  'Build Array': {
    with: '+ [7, 7]', x: { value: 7 },
    say: { en: 'Joins inputs. Concatenate puts them end to end; without it each input becomes a row.', th: 'รวม input เข้าด้วยกัน ถ้าเปิด Concatenate จะต่อท้ายเป็นแถวเดียว ถ้าไม่เปิด แต่ละ input กลายเป็นหนึ่งแถวของ 2D array' },
    trap: { en: 'In the 2D result short rows are filled with 0.', th: 'ผลแบบ 2D แถวที่สั้นกว่าจะถูกเติม 0 ให้ยาวเท่ากัน' },
  },
  'Array Subset': {
    with: 'index 1, length 2', x: { index: 1, length: 2 },
    say: { en: 'Copies a slice: start here, take this many.', th: 'คัดลอกออกมาช่วงหนึ่ง: เริ่มที่ index นี้ เอากี่ตัว (length)' },
    trap: { en: 'The second number is a length, not an end index. Asking for too many just stops at the end.', th: 'เลขตัวที่สองคือจำนวนตัว ไม่ใช่ index สุดท้าย ถ้าขอเกินจะได้เท่าที่มี' },
  },
  'Array Max & Min': {
    with: '', x: {},
    say: { en: 'Finds the largest and smallest value and where they are.', th: 'หาค่ามากสุดกับน้อยสุด พร้อมบอกว่าอยู่ที่ index ไหน' },
    trap: { en: 'If the value repeats you get the index of the first one.', th: 'ถ้าค่าซ้ำกัน จะได้ index ของตัวแรกที่เจอ' },
  },
  'Sort 1D Array': {
    with: '', x: {},
    say: { en: 'Puts the values in order, small to large.', th: 'เรียงจากน้อยไปมากเสมอ' },
    trap: { en: 'For large to small, add Reverse 1D Array after it.', th: 'อยากได้มากไปน้อย ต้องต่อ Reverse 1D Array ตามหลัง' },
  },
  'Search 1D Array': {
    with: 'element 9', x: { value: 9 },
    say: { en: 'Tells you at which index a value sits.', th: 'บอกว่าค่าที่หาอยู่ที่ index ไหน' },
    trap: { en: 'Not found gives -1, not 0. 0 means it is the first element.', th: 'หาไม่เจอได้ -1 ไม่ใช่ 0 เพราะ 0 แปลว่าเจอที่ตัวแรก' },
  },
  'Split 1D Array': {
    with: 'index 1', x: { index: 1 },
    say: { en: 'Cuts one array into two.', th: 'หั่น array เดียวเป็นสองท่อน' },
    trap: { en: 'The element at the index goes to the second piece.', th: 'ตัวที่อยู่ตรง index นั้นไปอยู่ท่อนที่สอง' },
  },
};

const show = (v: number | number[] | number[][]): string => (Array.isArray(v) ? `[${v.map(show).join(', ')}]` : String(v));

const DAQ_HELP: Text[] = [
  { en: 'Say which terminal, what signal and which range: Dev1/ai0, voltage, ±10 V.', th: 'บอกว่าวัดที่ขาไหน สัญญาณอะไร ช่วงเท่าไร เช่น Dev1/ai0, voltage, ±10 V' },
  { en: 'Say how fast and how many: 1000 samples per second, 500 samples.', th: 'บอกว่าวัดเร็วแค่ไหนและกี่จุด เช่น 1000 sample ต่อวินาที จำนวน 500 sample' },
  { en: 'Optional. Say what to wait for, such as a rising edge on PFI0. Without it the task begins at once.', th: 'ไม่ใส่ก็ได้ ใช้บอกว่าให้รออะไรก่อน เช่น ขอบขาขึ้นที่ PFI0 ถ้าไม่ใส่ task เริ่มทันที' },
  { en: 'Go. The device now runs by itself, or waits for the trigger.', th: 'สั่งเริ่ม จากนั้นอุปกรณ์ทำงานเอง หรือรอ trigger ถ้าตั้งไว้' },
  { en: 'Bring the samples from the buffer into LabVIEW. For continuous tasks only this step goes in the loop.', th: 'ดึง sample จาก buffer เข้ามาใน LabVIEW ถ้าเป็นงาน Continuous มีแค่ขั้นนี้ที่อยู่ใน loop' },
  { en: 'Stop the measurement. The settings stay, so it can start again.', th: 'หยุดวัด แต่ค่าที่ตั้งไว้ยังอยู่ จึงสั่งเริ่มใหม่ได้' },
  { en: 'Give the device back. Without it the next task can get a "resource reserved" error.', th: 'คืนอุปกรณ์ให้ระบบ ถ้าลืม task ถัดไปอาจได้ error ว่าอุปกรณ์ถูกจองอยู่' },
];

const MECH_HELP: Record<Mech, Text> = {
  'Switch When Pressed': { en: 'Light switch: changes as you press, and stays.', th: 'เหมือนสวิตช์ไฟ: เปลี่ยนตอนกดลง แล้วค้างไว้' },
  'Switch When Released': { en: 'The same, but it changes when you let go.', th: 'เหมือนกัน แต่เปลี่ยนตอนปล่อยมือ แล้วค้างไว้' },
  'Switch Until Released': { en: 'Doorbell: TRUE only while you hold it.', th: 'เหมือนกริ่งประตู: เป็น TRUE เฉพาะตอนกดค้าง' },
  'Latch When Pressed': { en: 'TRUE from the press until the VI reads it once.', th: 'เป็น TRUE ตั้งแต่กดลง พอ VI อ่านหนึ่งครั้งก็กลับเอง' },
  'Latch When Released': { en: 'TRUE from letting go until the VI reads it once. This is how a Stop button works.', th: 'เป็น TRUE ตอนปล่อยมือ พอ VI อ่านหนึ่งครั้งก็กลับเอง ปุ่ม Stop เป็นแบบนี้' },
  'Latch Until Released': { en: 'TRUE until the VI has read it and you have let go.', th: 'เป็น TRUE จนกว่า VI จะอ่านแล้ว และปล่อยมือแล้ว ทั้งสองอย่าง' },
};

/** Button held from t2 to t6, VI reads at t4 and t8; the red line is the value of the control. */
function MechLine({ action }: { action: Mech }) {
  const X = (t: number) => 6 + t * 18;
  const [on, off] = mechTrace(action, 2, 6, [4, 8]);
  return (
    <svg className="mech" viewBox="0 0 180 34" role="img" aria-label={`TRUE from t${on}${off === null ? ' and stays' : ` to t${off}`}`}>
      <rect x={X(2)} y={2} width={X(6) - X(2)} height={30} fill="#dbeafe" />
      {[4, 8].map((t) => <line key={t} x1={X(t)} x2={X(t)} y1={2} y2={32} stroke="#1b1a17" strokeWidth={1.2} strokeDasharray="3 2" />)}
      <path d={`M${X(0)} 28H${X(on)}V8${off === null ? `H${X(9)}` : `H${X(off)}V28H${X(9)}`}`} fill="none" stroke="#e03131" strokeWidth={2.4} />
    </svg>
  );
}

function Pic({ id, lang }: { id: string; lang: Lang }) {
  const v = visuals.get(id);
  return v ? <Picture path={v.png} alt={v.alt[lang]} /> : null;
}

/** First page of the cheat sheet: the three things worth knowing by heart, each with a worked example. */
export function QuickSheet({ lang }: { lang: Lang }) {
  const t = (en: string, th: string) => (lang === 'th' ? th : en);
  return (
    <section className="sheet-course">
      <h2 className="hl-course">{t('Exam: 40 questions, 60 minutes, pass at 70% (28 correct)', 'ข้อสอบ 40 ข้อ 60 นาที ผ่านที่ 70% (ถูก 28 ข้อ)')}</h2>
      <div className="sheet-lesson">
        <h3><mark>{t('12 array functions', '12 function ของ array')}</mark></h3>
        <p className="say">{t('An array is a row of boxes numbered from 0. Every example below starts from ', 'Array คือกล่องเรียงกัน เลขกล่องเริ่มจาก 0 ทุกตัวอย่างข้างล่างเริ่มจาก ')}<code>{show(A)}</code></p>
        <Pic id="ni-core1-L08-6" lang={lang} />
        <Pic id="ni-core1-L08-8" lang={lang} />
        <p className="say">{t('A 2D array is a table. The first index is always the row, the second is the column: row 2 is the green line, column 8 the dark one, and [0, 6] is 27.', '2D array คือตาราง index แรกคือแถวเสมอ index ที่สองคือคอลัมน์ ในรูป: แถว 2 คือกรอบเขียว คอลัมน์ 8 คือกรอบเข้ม และช่อง [0, 6] คือ 27')}</p>
        {ARRAY_FNS.map((f) => {
          const h = ARRAY_HELP[f.name];
          return (
            <div key={f.name} className="quick">
              <b>{f.name}</b> {h.say[lang]}
              <div className="eg">
                {f.name !== 'Initialize Array' && show(A)} {h.with}
                {f.run({ a: A, index: 0, length: 0, value: 0, ...h.x }).map(([k, v]) => <span key={k}> → {k}: <b>{show(v)}</b></span>)}
              </div>
              <div className="pen red">★ {h.trap[lang]}</div>
            </div>
          );
        })}
      </div>
      <div className="sheet-lesson">
        <h3><mark>{t('DAQmx: 7 steps in order', 'DAQmx: 7 ขั้นตามลำดับ')}</mark></h3>
        <Pic id="v-daqmx-finite" lang={lang} />
        <p className="say">{t('Every measurement follows the same order. The picture is a finite one: 1000 samples per second, 500 samples, so it takes 500 ÷ 1000 = 0.5 s.', 'ทุกงานวัดเรียงลำดับเดียวกัน ในรูปเป็นงานแบบ Finite (วัดจำนวนจำกัดแล้วจบ): 1000 sample ต่อวินาที จำนวน 500 sample จึงใช้เวลา 500 ÷ 1000 = 0.5 วินาที')}</p>
        <table><tbody>{DAQMX_ORDER.map((s, i) => <tr key={s}><th>{i + 1}. {s}</th><td>{DAQ_HELP[i][lang]}</td></tr>)}</tbody></table>
        <p className="pen red">★ {t('Samples per channel means two different things. Finite: how many to measure. Continuous: only the size of the buffer.', 'samples per channel มีสองความหมาย Finite: จำนวนที่จะวัด Continuous: เป็นแค่ขนาดของ buffer')}</p>
        <Pic id="ni-core1-L08-40" lang={lang} />
        <p className="say">{t('Reading several channels as 2D DBL gives a table: one row per channel, one column per sample. To get channel 2, index row 2.', 'อ่านหลาย channel แบบ 2D DBL จะได้ตาราง: หนึ่งแถวคือหนึ่ง channel หนึ่งคอลัมน์คือหนึ่ง sample อยากได้ channel 2 ให้ Index Array ที่แถว 2')}</p>
      </div>
      <div className="sheet-lesson">
        <h3><mark>{t('Mechanical action of a button', 'Mechanical action ของปุ่ม')}</mark></h3>
        <p className="say">{t('How a button behaves when you press it. Blue: your finger holds the button. Dashed lines: the VI reads the button. Red line up: the value is TRUE.', 'คือนิสัยของปุ่มเวลาถูกกด แถบฟ้า: ช่วงที่นิ้วกดค้าง เส้นประ: จังหวะที่ VI อ่านค่าปุ่ม เส้นแดงอยู่สูง: ค่าเป็น TRUE')}</p>
        <table><tbody>{MECH.map((m) => <tr key={m}><th>{m}<MechLine action={m} /></th><td>{MECH_HELP[m][lang]}</td></tr>)}</tbody></table>
        <p className="pen red">★ {t('Switch stays until you press again. Latch goes back by itself after the VI reads it, so a latched button cannot have a local variable.', 'Switch ค้างจนกว่าจะกดอีกครั้ง ส่วน Latch กลับเองหลัง VI อ่าน ปุ่มแบบ Latch จึงใช้ local variable ไม่ได้')}</p>
      </div>
    </section>
  );
}
