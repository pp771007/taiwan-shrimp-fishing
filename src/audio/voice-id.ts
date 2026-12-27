/** 一句話對到哪個錄音檔。從內容算：台詞一改就對不到舊的錄音，不會嘴上講的跟字幕不一樣 */
export function voiceId(who: string, text: string): string {
    let h = 0x811c9dc5;
    for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0)!, 0x01000193);
    return `${who}-${(h >>> 0).toString(36)}`;
}
