/** 牆上的日曆今天要印什麼 */
export interface Almanac {
    /** 民國幾年 */
    year: number;
    month: number;
    day: number;
    week: string;
    /** 年表以外的年份是空的 */
    lunar: string;
    /** 放假的日子印紅字 */
    off: boolean;
}

/**
 * 農曆年表，從 2025 年過年排到 2100 年過年前：一年一個三十六進位的數字，
 * 最低四個位元是閏幾月，再往上每個位元是那個月有沒有三十天。
 * 出自香港天文台的公曆農曆對照表 https://www.hko.gov.hk/tc/gts/time/conversion1_text.htm
 * 不用瀏覽器內建的農曆：Chrome 會算錯月初，2027 年的過年晚了一天
 */
const YEARS = (
    '1aae mkw jw0 13sl 141c gww y8z 1028 21pn zs0 z80 2b3q wj4 er4 gxh hxs 102o 2eci 16w0 2k47 15jk wnk 1tcl ew0 i1c 176r 1aq8 2omg '
    + '1a1s 15k0 wo6 wog gv4 llg n68 n0w 1a2b ks0 1uwn gc0 wq8 1vhh h40 100g 21lw zog 2c0o xg0 gcw xqu xu8 hwg 10t0 174g 1600 2ic3 '
    + '13s0 27zb gv4 xu8 1wkl lk0 1aa8 195w kog 13so er4 gxc y92 102o n4w 215g zm8 xbk 1t4i'
).split(' ').map((code) => parseInt(code, 36));

/** 第幾天。用世界時間的零點數，夏令時間不會多一天少一天 */
const dayNo = (year: number, month: number, day: number): number => Date.UTC(year, month - 1, day) / 864e5;
const FIRST = dayNo(2025, 1, 29);

interface Lunar {
    month: number;
    day: number;
    leap: boolean;
}
function lunarOf(no: number): Lunar | null {
    let left = no - FIRST;
    if (left < 0) return null;
    for (const code of YEARS) {
        const leapMonth = code & 15;
        for (let i = 0; i < (leapMonth ? 13 : 12); i++) {
            const long = (code >> (4 + i)) & 1 ? 30 : 29;
            // 閏幾月就排在那個月後面，之後的月份都往後挪一格
            if (left < long) return { month: leapMonth && i >= leapMonth ? i : i + 1, day: left + 1, leap: leapMonth > 0 && i === leapMonth };
            left -= long;
        }
    }
    return null;
}

const NUMBER = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
const dayName = (d: number): string =>
    d <= 10 ? `初${NUMBER[d]}` : d < 20 ? `十${NUMBER[d - 10]}` : d === 20 ? '二十' : d < 30 ? `廿${NUMBER[d - 20]}` : '三十';
const lunarName = ({ month, day, leap }: Lunar): string => `${leap ? '閏' : ''}${month === 1 ? '正' : NUMBER[month]}月${dayName(day)}`;

/** 哪個節日前後。過年從除夕到元宵，端午和中秋前後各幾天：偶爾才來玩的人也碰得到 */
export function feastOf(now: Date): 'newyear' | 'dragonboat' | 'moon' | null {
    const no = dayNo(now.getFullYear(), now.getMonth() + 1, now.getDate());
    const next = lunarOf(no + 1);
    if (next?.month === 1 && next.day === 1 && !next.leap) return 'newyear';
    const lunar = lunarOf(no);
    if (!lunar || lunar.leap) return null;
    const { month, day } = lunar;
    return month === 1 && day <= 15 ? 'newyear' : month === 5 && day <= 10 ? 'dragonboat' : month === 8 && day >= 10 && day <= 20 ? 'moon' : null;
}

/** 《紀念日及節日實施條例》放假的日子，月-日。碰到週末的補假不算在內 */
const HOLIDAYS = new Set(['1-1', '2-28', '4-4', '5-1', '9-28', '10-10', '10-25', '12-25']);
const LUNAR_HOLIDAYS = new Set(['1-1', '1-2', '1-3', '5-5', '8-15']);
/** 清明是四月幾日。這條算式只在 2000 到 2099 年準 */
const tombDay = (year: number): number => Math.floor((year % 100) * 0.2422 + 4.81) - Math.floor((year % 100) / 4);

function holiday(year: number, month: number, day: number): boolean {
    if (HOLIDAYS.has(`${month}-${day}`) || (month === 4 && day === tombDay(year))) return true;
    const no = dayNo(year, month, day);
    const lunar = lunarOf(no);
    if (lunar && !lunar.leap && LUNAR_HOLIDAYS.has(`${lunar.month}-${lunar.day}`)) return true;
    // 小年夜、除夕：臘月有時候二十九天、有時候三十天，從初一往回數
    return [1, 2].some((n) => {
        const next = lunarOf(no + n);
        return next?.month === 1 && next.day === 1;
    });
}

export function almanac(now: Date): Almanac {
    const [year, month, day, week] = [now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getDay()];
    const lunar = lunarOf(dayNo(year, month, day));
    return {
        year: year - 1911, month, day,
        week: `星期${week ? NUMBER[week] : '日'}`,
        lunar: lunar ? lunarName(lunar) : '',
        off: week === 0 || week === 6 || holiday(year, month, day),
    };
}
