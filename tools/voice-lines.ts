// 每句話要怎麼念。台語照國字念會走音，所以另外寫台語用字和臺羅拼音；沒列在這裡的就照畫面上的字念國語。
//   npm run voice          列出還沒有錄音的句子
//   npm run voice -- 全部   每一句都列
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { BOSS, LINES, PA, RIVAL_VOICE } from '../src/app/lines.ts';
import { voiceId } from '../src/audio/voice-id.ts';
import { RIVALS } from '../src/engine/balance.ts';

/** 長輩和做生意的講台語，年輕人、小孩、老師講國語 */
const TAIGI_SPEAKERS = ['uncle', 'chef', 'boss'];

/** 畫面上的字 → [實際要念的字, 臺羅] */
const SAY: Record<string, Record<string, readonly [string, string]>> = {
    uncle: {
        '蝦窟會跑，人也要跟著跑。': ['蝦窟會走，人嘛愛綴咧走。', 'Hê-khut ē tsáu, lâng mā ài tuè leh tsáu.'],
        '不咬就是不咬，急也沒用。': ['毋食就是毋食，急嘛無效。', 'M̄ tsia̍h tō sī m̄ tsia̍h, kip mā bô-hāu.'],
        '我這支竿比你年紀還大。': ['我這枝釣竿比你較濟歲。', 'Guá tsit ki tiò-kuann pí lí khah tsē huè.'],
        '水泡旁邊的蝦比較有精神。': ['水泡邊仔的蝦仔較有精神。', 'Tsuí-pho pinn-á ê hê-á khah ū tsing-sîn.'],
        '放蝦了，前十五分鐘最會咬。': ['放蝦仔矣，頭前十五分鐘上𠢕食。', 'Pàng hê-á--ah, thâu-tsîng tsa̍p-gōo hun-tsing siōng gâu tsia̍h.'],
        '老闆，沒蝦啊！': ['頭家，無蝦仔啊！', 'Thâu-ke, bô hê-á--ah!'],
        '頭家，蝦是跑去哪？': ['頭家，蝦仔是走去佗位？', 'Thâu-ke, hê-á sī tsáu khì tó-uī?'],
        '有啦，是蝦不想理你。': ['有啦，是蝦仔無愛插你。', 'Ū--lah, sī hê-á bô ài tshap--lí.'],
        '來了來了。': ['來矣來矣。', 'Lâi--ah lâi--ah.'],
        '又一隻，歹勢喔。': ['閣一隻，歹勢喔。', 'Koh tsi̍t tsiah, pháinn-sè--ooh.'],
        '這就叫手感。': ['這就叫做手感。', 'Tse tō kiò-tsò tshiú-kám.'],
        '不錯喔，有在看浮標。': ['袂䆀喔，有咧看浮標。', 'Bē-bái--ooh, ū teh khuànn phû-phiau.'],
        '你是坐到蝦窟喔？': ['你是坐著蝦窟喔？', 'Lí sī tsē-tio̍h hê-khut--ooh?'],
        '雙弓！少年仔有你的。': ['雙弓！少年仔，有你的。', 'Siang-king! Siàu-liân-á, ū lí--ê.'],
        '雙弓喔，飲料記得拿。': ['雙弓喔，飲料會記得提。', 'Siang-king--ooh, ím-liāu ē-kì-tit the̍h.'],
        '這隻可以拍照了。': ['這隻會使翕相矣。', 'Tsit tsiah ē-sái hip-siòng--ah.'],
        '線不要繃那麼緊。': ['線莫搝遐爾絚。', 'Suànn mài khiú hiah-nī ân.'],
        '牠彈你就放，放完再收。': ['伊跳你就放，放了閣收。', 'I thiàu lí tō pàng, pàng liáu koh siu.'],
        '看到影就開槍，當然沒有。': ['看著影就開銃，當然嘛無。', 'Khuànn-tio̍h iánn tō khui-tshìng, tong-jiân mā bô.'],
        '牠還在考慮，你急什麼。': ['伊猶咧考慮，你急啥物。', 'I iáu teh khó-lī, lí kip siánn-mih.'],
        '暗的時候蝦最敢吃，顧好竿子。': ['暗的時陣蝦仔上敢食，釣竿顧予好。', 'Àm ê sî-tsūn hê-á siōng kánn tsia̍h, tiò-kuann kòo hōo hó.'],
        '三十年了……真的有。': ['三十冬矣……真正有。', 'Sann-tsa̍p tang--ah... tsin-tsiànn ū.'],
        '少年仔，輸贏一下。': ['少年仔，輸贏一下。', 'Siàu-liân-á, su-iânn--tsi̍t-ē.'],
        '來，讓你見識一下。': ['來，予你見識一下。', 'Lâi, hōo lí kiàn-sik--tsi̍t-ē.'],
        '有夠厲害，這罐給你。': ['有夠𠢕，這罐予你。', 'Ū-kàu gâu, tsit kuàn hōo--lí.'],
        '老了，手慢了。': ['老矣，手慢矣。', 'Lāu--ah, tshiú bān--ah.'],
        '薑是老的辣。': ['薑是老的薟。', 'Kiunn sī lāu--ê hiam.'],
        '少年仔，蝦王賽，你去報名。': ['少年仔，蝦王賽，你去報名。', 'Siàu-liân-á, hê-ông-sài, lí khì pò-miâ.'],
    },
    chef: {
        '這池的可以做胡椒蝦。': ['這池的會使做胡椒蝦。', 'Tsit tî--ê ē-sái tsò hôo-tsio-hê.'],
        '火要大，蝦要活。': ['火愛大，蝦愛活。', 'Hué ài tuā, hê ài ua̍h.'],
        '這桶有漂亮。': ['這桶有媠。', 'Tsit tháng ū suí.'],
        '老闆，沒蝦啊！': ['頭家，無蝦仔啊！', 'Thâu-ke, bô hê-á--ah!'],
        '老闆，蝦咧？': ['頭家，蝦仔咧？', 'Thâu-ke, hê-á--leh?'],
        '有啦，下面一整池。': ['有啦，下底規池。', 'Ū--lah, ē-té kui tî.'],
        '今天加菜。': ['今仔日加菜。', 'Kin-á-ji̍t ka-tshài.'],
        '這隻鹽烤剛好。': ['這隻用鹽烘拄拄好。', 'Tsit tsiah iōng iâm hang tú-tú-hó.'],
        '一盤的量有了。': ['一盤的量有矣。', 'Tsi̍t puânn ê liōng ū--ah.'],
        '這隻要剖開來烤。': ['這隻愛破開來烘。', 'Tsit tsiah ài phuà-khui lâi hang.'],
        '到嘴的又飛了。': ['到喙的閣飛去矣。', 'Kàu tshuì--ê koh pue--khì--ah.'],
        '這隻我不敢下鍋。': ['這隻我毋敢落鼎。', 'Tsit tsiah guá m̄-kánn lo̍h-tiánn.'],
        '會釣喔？那你會炒嗎？': ['會曉釣喔？啊你會曉炒無？', 'Ē-hiáu tiò--ooh? Ah lí ē-hiáu tshá--bô?'],
    },
    // 名字是玩家自己取的，念不出來，錄音裡就不叫名字
    boss: {
        '{name}喔？第一次來，先開一小時就好。': ['頭一擺來喔？先開一點鐘就好。', 'Thâu tsi̍t pái lâi--ooh? Sing khui tsi̍t tiám-tsing tō hó.'],
        '{name}來啦，今天好釣，每天都好釣。': ['來啦！今仔日好釣，逐工攏好釣。', 'Lâi--lah! Kin-á-ji̍t hó tiò, ta̍k kang lóng hó tiò.'],
        '{name}，坐幾小時？': ['欲坐幾點鐘？', 'Beh tsē kuí tiám-tsing?'],
        '竿子自己拿，餌在旁邊。': ['釣竿家己提，餌佇邊仔。', 'Tiò-kuann ka-kī the̍h, jī tī pinn--á.'],
        '剛剛才倒一整桶！': ['頭拄仔才倒規桶落去！', 'Thâu-tú-á tsiah tò kui tháng--lo̍h-khì!'],
        '有啦，在水裡。': ['有啦，佇水底。', 'Ū--lah, tī tsuí-té.'],
        '整點就放，再等一下。': ['整點就放，閣等一下。', 'Tsíng-tiám tō pàng, koh tán--tsi̍t-ē.'],
        '你昨天也這樣講。': ['你昨昏嘛按呢講。', 'Lí tsa-hng mā án-ne kóng.'],
        '位子自己挑，看誰一直中。': ['位家己揀，看啥人直直著。', 'Uī ka-kī kíng, khuànn siánn-lâng ti̍t-ti̍t tio̍h.'],
        '還有時間，趕快坐。': ['猶有時間，緊坐。', 'Iáu ū sî-kan, kín tsē.'],
        '有喔？拿來秤。': ['有喔？提來磅。', 'Ū--ooh? The̍h lâi pōng.'],
        '來，放秤上。': ['來，囥磅仔頂。', 'Lâi, khǹg pōng-á tíng.'],
        '釣這麼多，你是來上班的喔。': ['釣遮爾濟，你是來上班的喔。', 'Tiò tsiah-nī tsē, lí sī lâi siōng-pan--ê--ooh.'],
        '留幾隻給別人釣啦。': ['留幾隻仔予別人釣啦。', 'Lâu kuí tsiah-á hōo pa̍t-lâng tiò--lah.'],
        '最近收太多了，算便宜一點啦。': ['最近收傷濟矣，算較俗咧啦。', 'Tsuè-kīn siu siunn tsē--ah, sǹg khah sio̍k--leh--lah.'],
        '沒錢沒關係，池子幫我刷一刷。': ['無錢無要緊，池仔共我鑢鑢咧。', 'Bô tsînn bô-iàu-kín, tî-á kā guá lù-lù--leh.'],
        '刷得比我還乾淨。半小時，去釣。': ['鑢甲比我較清氣。半點鐘，去釣。', 'Lù kah pí guá khah tshing-khì. Puànn tiám-tsing, khì tiò.'],
        '那支遙控器！我找三個月了！': ['彼枝遙控器！我揣三個月矣！', 'Hit ki iâu-khòng-khì! Guá tshuē sann kò gue̍h--ah!'],
        '終於可以不用看股票了。': ['總算毋免閣看股票矣。', 'Tsóng-sǹg m̄-bián koh khuànn kóo-phiò--ah.'],
        '蝦王{name}來了，大家讓一下。': ['蝦王來矣，逐家閃一下。', 'Hê-ông lâi--ah, ta̍k-ke siám--tsi̍t-ē.'],
        '蝦王賽喔？位子用抽的。': ['蝦王賽喔？位用抽的。', 'Hê-ông-sài--ooh? Uī iōng thiu--ê.'],
        '謝謝，錢數一下。': ['多謝，錢算一下。', 'To-siā, tsînn sǹg--tsi̍t-ē.'],
    },
    // 國語裡夾的台語
    kid: {
        '阿公說釣到才能吃冰。': ['阿公說釣到才能吃冰。', '國語；「阿公」念台語 a-kong'],
        '阿公你看！': ['阿公你看！', '國語；「阿公」念台語 a-kong'],
        '我贏了！阿公我贏了！': ['我贏了！阿公我贏了！', '國語；「阿公」念台語 a-kong'],
        '你作弊啦！我要跟我阿公講！': ['你作弊啦！我要跟我阿公講！', '國語；「阿公」念台語 a-kong'],
    },
    pa: {
        '現在放蝦！': ['現在放蝦！這馬放蝦仔！', '前半國語；後半台語 Tsit-má pàng hê-á!'],
    },
};

export interface Take {
    who: string;
    text: string;
    id: string;
    taigi: boolean;
    say: string;
    tl: string;
}
const spoken: Record<string, string[]> = {};
for (const [who, cues] of Object.entries({ ...LINES, boss: BOSS, pa: PA })) spoken[who] = Object.values(cues).flat();
for (const { id, line } of RIVALS) (spoken[RIVAL_VOICE[id] ?? id] ??= []).push(line);
export const takes: Take[] = Object.entries(spoken).flatMap(([who, texts]) =>
    [...new Set(texts)].map((text) => {
        const taigi = TAIGI_SPEAKERS.includes(who);
        const own = SAY[who]?.[text];
        if (taigi && !own) throw new Error(`${who}「${text}」還沒寫台語怎麼念`);
        return { who, text, id: voiceId(who, text), taigi, say: own?.[0] ?? text, tl: own?.[1] ?? '' };
    }));

if (import.meta.main) {
    const all = process.argv.includes('全部');
    const has = (id: string) => existsSync(join(import.meta.dirname, '..', 'src', 'audio', 'voices', `${id}.mp3`));
    for (const t of takes) if (all || !has(t.id)) console.log([t.id, t.taigi ? '台語' : '國語', t.text, t.say === t.text ? '' : t.say, t.tl].join('\t'));
}
