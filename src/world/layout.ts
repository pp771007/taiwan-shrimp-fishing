/** 店裡東西擺哪裡（公尺，水面 y = 0）。畫面、鏡頭、倒影三邊都從這裡拿 */
export const FLOOR_Y = -0.5;
export const RIM_TOP = 0.13;
export const RIM_W = 0.24;
export const CEILING_Y = 2.95;
export const ROOM = { x: 6.6, z: 5.2 };
/** 椅面高度 */
export const STOOL_Y = FLOOR_Y + 0.42;

/** 日光燈：三排，每排三支 */
export const TUBES = { y: 2.5, z: [-2.5, 0, 2.5], x: [-3.6, 0, 3.6], len: 2.1 } as const;

export const SIGN = { x: 0, y: 2.18, w: 4.1, h: 1.02 };
export const LED = { y: 1.42, w: 4.5, h: 0.316 };

export const COUNTER = { x: -3.9, z: -4.0, w: 2.3, d: 0.62, h: 0.98 };
/**
 * 櫃台後面的木棧板，老闆踩在上面才搆得到桌面：左邊疊兩層，靠外面那頭只有一層當階梯。
 * 一層要比他提著的桶子離腳底矮，下層要多長出一個桶子遠，走出來的時候桶子才不會刮到
 */
export const PALLETS = { h: 0.16, d: 0.72, z: COUNTER.z - 0.72, left: -4.62, top: -3.5, out: -2.84 };
export const FRIDGE = { x: -5.75, z: -4.65 };
export const GRILL = { x: 4.5, z: -3.95, top: FLOOR_Y + 0.86 };
/** 門邊的夾娃娃機，正面朝店裡 */
export const CLAW_AT = { x: 3.6, z: ROOM.z - 0.52 };
/** 牆上的全身鏡，在電視底下 */
export const MIRROR = { x: 2.95, y: FLOOR_Y + 0.98, z: -ROOM.z + 0.115, w: 0.78, h: 1.72 };
/** 牆上的高手榜，在跑馬燈底下 */
export const ROLL = { x: 0, y: 0.7, z: -ROOM.z + 0.09, w: 2.3, h: 0.95 };
/** 老闆背後的日曆，貼著價目表的左下角：直的手機在櫃台看得到整張 */
export const CALENDAR = { x: -4.39, y: 1.09, w: 0.4, h: 0.55 };
export const DOOR = { x: 0, w: 3.2, h: 2.35 };
/** 左右兩面牆上的窗。`s`：-1 左、1 右 */
export const WINDOWS = { w: 1.4, h: 0.85, y: 1.55, z: (s: number) => 0.1 * s - 0.2 };
/** 靠牆放的：洗手台、疊著的備用椅、飲料籃、保麗龍箱。`w` 是沿著牆多長、`d` 是離牆多深 */
export const SINK = { x: ROOM.x - 0.32, z: 1.9, w: 1.25, d: 0.5 };
export const SPARES = { x: ROOM.x - 0.35, z: 3.35, w: 0.42, d: 0.42 };
export const CRATES = { x: ROOM.x - 0.29, z: -1.1, w: 0.54, d: 0.38 };
export const FOAM = { x: -ROOM.x + 0.34, z: 1.6, w: 0.82, d: 0.48 };
/** 拖把和水桶、分類垃圾桶；滅火器靠著門那面牆，`w` 一樣是沿著牆 */
export const MOP = { x: ROOM.x - 0.27, z: 2.83, w: 0.34, d: 0.36 };
export const BINS = { x: -ROOM.x + 0.27, z: 2.42, w: 0.66, d: 0.34 };
export const EXTINGUISHER = { x: -2.2, z: ROOM.z - 0.17, w: 0.2, d: 0.2 };
