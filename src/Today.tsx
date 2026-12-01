import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { ReactNode } from 'react';
import { currents, residentArt, scenes, stages, tierArt } from './art';
import { Image } from './web/image';
import { noteResultViewed } from './review';
import { blobToDataUrl, canShareNatively, shareImage } from './web/native';
import { LayeredReading } from './DailyReading';
import { addDays, calendarEvents, dateKey, dateLabel, readDay, residentIndex, shortDate, tierColors, tiers, type Profile } from './domain';
import { NameReadingDetails, TypeFortunes, TypeTraits } from './NameReading';
import { SelectedQuestionReading } from './Questions';
import { TideFlow } from './ResidentCard';
import { shareGodArt } from './shareArt';
import { ctxFor, DAY_STAGES, FIVE_PHASES, labelOf, OUTER, SEASON, STAGES, stageFor } from './scoring';
import { Meter, MoonFacts, SeaGlobe } from './TideCharts';
import { GodAnimation } from './GodAnimation';
import { Scene } from './Story';
import { colorRuns, typeTextMarks } from './marks';
import { fortuneFor, tomorrowFor } from './fortune';
import { FortuneAreas, LuckyCard, TomorrowCard } from './FortuneDetail';
import { Gloss, GlossHint, TermText } from './Glossary';
import type { Person } from './People';
import { ResultPoster } from './ResultPoster';
import { createPortal } from 'react-dom';
import { makePosterImage } from './posterImage';
import { Float, glow } from './Visual';
import { Art, Button, C, Card, Chip, Chips, Fold, NextLinks, S, Tile, display, rounded, ui, useColumns } from './ui';
import { findQuestion, nextTideChange, ownResident, revisitQuestion, type Question, type Reflection, type SavedQuestion } from './voyage';
import { type SavedTarotDraw } from './DailyTarot';
import { isLocked, Premium, usePlan } from './Premium';

type Reading = ReturnType<typeof readDay>;
// 結果の演出は、その人・その日の初回だけフル再生。再訪は即表示（「もう一度」で再生できる）。
const seenResults = new Set<string>();
type FoldId = 'why' | 'me' | 'layers' | 'flow' | 'moon';

export function Today({ people, activeId, onSwitch, onAdd, onManage, today, profile, goMyth, openCalendar, create, ranks, questions, reflections, openQuestion, openQuestions, openHomecoming, tarotDraw, tarotLog, onDrawTarot,
  shareTideCard, openExplanation, selectedQuestion, view = 'result', openReading }: {
  people: Person[]; activeId: number | null; onSwitch: (id: number) => void; onAdd: () => void; onManage: () => void;
  today: Date; profile: Profile | null; goMyth: () => void; openCalendar: (date: Date, mode: 'current' | 'stage') => void;
  create: () => void; ranks: (date: Date) => void;
  questions: SavedQuestion[]; reflections: Reflection[]; openQuestion: (id: string) => void;
  openQuestions: () => void; openHomecoming: (year: number) => void;
  tarotDraw: SavedTarotDraw | null; tarotLog: SavedTarotDraw[]; onDrawTarot: (cardId: string) => void;
  shareTideCard: () => void; openExplanation: () => void;
  selectedQuestion?: { question: Question; saved: boolean; toggle: () => void; compare: () => void };
  /** result＝占い（ポスターとタイプ紹介）／reading＝鑑定（今日の鑑定書だけを独立させた画面） */
  view?: 'result' | 'reading'; openReading?: () => void;
}) {
  const [offset, setOffset] = useState(0);
  const [shareMessage, setShareMessage] = useState('');
  const plan = usePlan();
  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  const { desktop } = useColumns();
  const [fold, setFold] = useState<FoldId | null>(null);
  const [showName, setShowName] = useState(false);
  const toggle = (id: FoldId) => setFold(current => current === id ? null : id);
  const date = addDays(today, offset);
  const [replay, setReplay] = useState(0);
  const [skipKey, setSkipKey] = useState('');
  const seenKey = activeId + '-' + dateKey(date);
  const playKey = seenKey + '-' + replay;
  const wasSeen = useMemo(() => replay === 0 && seenResults.has(seenKey), [seenKey, replay]);
  useEffect(() => { seenResults.add(seenKey); }, [seenKey]);
  // 今日の結果を見たことを記録し、条件がそろっていたら、App Store の評価をお願いする（review.ts）。
  useEffect(() => { if (profile && offset === 0) noteResultViewed(today); }, [seenKey, !!profile]);
  const instant = wasSeen || skipKey === playKey;
  const reading = profile && readDay(date, profile);
  const c = reading?.context ?? ctxFor(date);
  const stageIndex = stageFor(c, profile?.t);
  const events = calendarEvents(date, profile);
  const previous = offset === 0 && revisitQuestion(events, today, questions, reflections);
  const question = previous && findQuestion(previous.id);
  const next = nextTideChange(today);
  const isNewMoon = events.some(event => event.includes('新月'));
  const isFullMoon = events.some(event => event.includes('満月'));
  const isToday = offset === 0;
  const resident = profile && ownResident(profile);
  const currentQuestion = isToday && profile ? selectedQuestion : undefined;
  const revisit = question && previous && question.id !== currentQuestion?.question.id ? question : null;
  const departureDay = isToday && events.includes('私の出航日') && (!previous || !previous.title.startsWith('出航日'));
  const tideChange = isToday && events.some(event => event.includes('潮替わり'));
  const homecoming = isToday && events.includes('帰郷の年');
  const dayWord = isToday ? '今日' : shortDate(c);

  function selectDay(value: number) {
    setOffset(Math.min(0, value));
    setShareMessage('');
    setFold(null);
  }

  async function saveImage() {
    if (!reading) return;
    setShareMessage('画像を作っています…');
    const rank = reading.row.rank;
    let stage = '画像の作成';
    try {
      const blob = await makePosterImage({
        color: ['#efd393', '#b6dfc4', '#c1d2ef', '#ff5a4d', '#e0245e'][rank <= 16 ? 0 : rank <= 56 ? 1 : rank <= 104 ? 2 : rank <= 144 ? 3 : 4],
        level: rank <= 16 ? 0 : rank <= 56 ? 1 : rank <= 104 ? 2 : rank <= 144 ? 3 : 4,
        godUrl: shareGodArt[reading.row.t.mod], dateText: dateLabel(c),
        personName: activePerson && !activePerson.me ? activePerson.inputs.name : undefined,
        plate: labelOf(reading.row.t), band: resident?.band ?? '', rank, dayWord, line: reading.outlook.line, marks: reading.outlook.marks, action: reading.outlook.action,
      });
      setShareMessage('');
      // iOS アプリ版：WebView ではダウンロードできないので、ネイティブの共有シート（写真に保存など）で渡す。
      if (canShareNatively()) { stage = '共有シートへの受け渡し'; await shareImage(await blobToDataUrl(blob)); return; }
      setPosterUrl(URL.createObjectURL(blob));
    } catch (error) {
      setShareMessage('画像を保存できませんでした（' + stage + 'で失敗：' + (error instanceof Error ? error.message : String(error)).slice(0, 80) + '）。もう一度お試しください。');
    }
  }

  const dayNavigation = <View style={S.between}>
    <Chip onPress={() => selectDay(offset - 1)}>‹ 前の日</Chip>
    <Chip active={offset === 0} onPress={() => selectDay(0)}>今日</Chip>
  </View>;

  const moonCard = <View style={S.stack}>
    <Text style={S.h3}>{c.moon}　·　{c.phaseTide}</Text>
    <SeaGlobe key={'globe-' + c.Y + '-' + c.MO + '-' + c.DA} context={c} />
    <MoonFacts key={'facts-' + c.Y + '-' + c.MO + '-' + c.DA} context={c} />
    {(isNewMoon || isFullMoon) && <Text style={S.body}>{isNewMoon ? '新月：これから始めたいことを一つ選ぶ節目です。' : '満月：いま手元にあるものを確かめる節目です。'}</Text>}
  </View>;

  /* ---------- はじめての人：目的別の入口 ---------- */
  if (!reading || !profile) return <View style={S.stack}>
    <View style={{ gap: 4 }}>
      <Text style={S.kicker}>生年月日と名前でひらく、あなただけの海</Text>
      <Text accessibilityRole="header" style={styles.welcome}>今日のあなたの海は、{'\n'}凪か、荒波か。</Text>
      <Gloss style={S.body}>潮環占いは、年の海流・月の満ち欠け・あなたの名札を重ねて、今日の運勢を160通りの順位で読む占いです。</Gloss>
      <GlossHint />
    </View>
    <View style={desktop ? { flexDirection: 'row', gap: 13, alignItems: 'stretch' } : S.stack}>
    <Door fill={desktop} color={C.gold} big badge="まずはこれ" kicker="占い" title="今日の運勢を占う" hint="生年月日と名前だけ・30秒" cta="占ってみる" onPress={create}
      art={<Float><GodAnimation forcePlay index={4} style={{ width: 104 }} /></Float>} />
    </View>
    <Fold title="今日の海をのぞく" hint="日付と月だけでわかる、今日の海のようす" open={fold === 'moon'} onToggle={() => toggle('moon')}>
      <Text style={S.tiny}>{c.yearPillar}　／　{OUTER[c.outer].n}　／　{STAGES[stageIndex].n}</Text>
      {moonCard}
    </Fold>
    <Text style={S.tiny}>入力した内容はこの端末の中だけで使います。</Text>
  </View>;

  /* ---------- 結論ファースト ---------- */
  const { outlook, row } = reading;
  // 荒波・轟沈は「注意」を赤で示し、ゆっくり脈打つ光で目を引く。
  const tierColor = ['#efd393', '#b6dfc4', '#c1d2ef', '#ff5a4d', '#e0245e'][reading.layers.day];
  const activePerson = people.find(person => person.id === activeId);
  const fortune = fortuneFor(reading, profile);
  const tomorrow = isToday ? tomorrowFor(today, profile, row.rank) : null;
  const goStrong = reading.force.go >= .5;
  const changeStrong = reading.force.change >= .5;
  return <View style={S.stack}>
    {view === 'result' && <>
    <Pressable accessible={false} onPress={() => setSkipKey(playKey)}>
      <ResultPoster key={playKey + (instant ? 'i' : '')} reading={reading} band={resident?.band} dateText={dateLabel(c)} dayWord={dayWord}
        personName={activePerson && !activePerson.me ? activePerson.inputs.name : undefined} instant={instant} />
    </Pressable>
    <View style={styles.toolbar}>
      <Chip onPress={() => setReplay(value => value + 1)}>▶ もう一度</Chip>
      {Platform.OS === 'web' && <Chip onPress={() => { void saveImage(); }}>🖼 画像で保存</Chip>}
    </View>
    {posterUrl && typeof document !== 'undefined' && createPortal(<div role="dialog" aria-label="結果の画像" onClick={() => { URL.revokeObjectURL(posterUrl); setPosterUrl(null); }}
      style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(8,12,24,.92)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: 16, overflowY: 'auto' }}>
      <img src={posterUrl} alt="今日の運勢の画像" onClick={event => event.stopPropagation()} style={{ width: 'min(100%, 380px)', height: 'auto', borderRadius: 18 }} />
      <div onClick={event => event.stopPropagation()} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
        <a href={posterUrl} download="潮環占い-今日の運勢.png" style={{ padding: '12px 22px', borderRadius: 999, background: C.gold, color: '#1b2436', fontWeight: 900, fontSize: 16, textDecoration: 'none' }}>画像を保存</a>
        {typeof navigator !== 'undefined' && !!navigator.canShare && <button type="button" style={{ padding: '12px 22px', borderRadius: 999, border: '1px solid ' + C.line, background: 'transparent', color: C.ink, fontWeight: 800, fontSize: 16 }}
          onClick={() => { void fetch(posterUrl).then(response => response.blob()).then(blob => navigator.share({ files: [new File([blob], '潮環占い-今日の運勢.png', { type: 'image/png' })] })).catch(() => {}); }}>共有する</button>}
        <button type="button" onClick={() => { URL.revokeObjectURL(posterUrl); setPosterUrl(null); }} style={{ padding: '12px 22px', borderRadius: 999, border: '1px solid ' + C.line, background: 'transparent', color: C.ink, fontWeight: 800, fontSize: 16 }}>閉じる</button>
      </div>
      <div style={{ color: C.muted, fontSize: 12 }}>保存できないときは、画像を長押ししてください。</div>
    </div>, document.body)}
    {!!shareMessage && <Text selectable accessibilityLiveRegion="polite" style={S.tiny}>{shareMessage}</Text>}
    </>}
    {dayNavigation}
    {view === 'result' && <Chips>
      <Chip onPress={onManage}>⚙ 管理・削除</Chip>
    </Chips>}

    {view === 'reading' && <>
    <View style={styles.readingHero}>
      <Text accessibilityRole="header" style={[styles.readingTier, { color: tierColor }]}>{outlook.title}</Text>
      <Text style={styles.readingRank}>{row.rank} 位 / 160</Text>
      <Text style={styles.readingLine}>{colorRuns(outlook.line, outlook.marks).map((run, k) => <Text key={k} style={run.color ? { color: run.color, fontWeight: '900' } : undefined}>{run.text}</Text>)}</Text>
    </View>
    <View style={styles.bookHead}>
      <Text style={[S.kicker, { color: tierColor }]}>{dateLabel(c)}</Text>
      <Text accessibilityRole="header" style={styles.bookTitle}>{dayWord}の鑑定書</Text>
      <Text style={S.tiny}>ゆっくり下へ。章がひとつずつ、ひらいていきます。</Text>
    </View>

    <View key={'story' + seenKey}>
      <Scene index={0} color={tierColor} kicker={dayWord + 'の海'} title={outlook.title + 'の日'} lead={fortune.sea} next="四つの運勢">
        {tierArt[reading.layers.day] && <View style={[S.card, { borderColor: tierColor + '88' }]}><Art source={tierArt[reading.layers.day]!} height={190} label={outlook.title + 'の海'} /></View>}
        <Text style={styles.detail}>{outlook.detail}</Text>
        <Meter title="自分が進む力" value={reading.force.go} color={tierColor} caption={goStrong ? '強い' : '控えめ'} />
        <Meter title="周りを変える力" value={reading.force.change} color="#a8c4f0" caption={changeStrong ? '強い' : '控えめ'} delay={220} />
        <View style={styles.reason}>
          <TermText id="今日の一手" style={S.kicker}>{dayWord + 'のおすすめの過ごし方'}</TermText>
          <Text style={S.body}>{goStrong && changeStrong ? '動くことも、人を巻き込むことも通りやすい日' : goStrong ? '自分のことは進むけれど、人を動かすのは難しい日' : changeStrong ? '自分で進めるより、人に頼るほうがうまくいく日' : '進むよりも、守って休むほうが得をする日'}。だから{dayWord}は、{goStrong && changeStrong ? '自分から動き、周りも巻き込んでいく' : goStrong ? '周りに頼らず、自分のことを進める' : changeStrong ? '一人で抱えず、周りに頼る' : '無理に進まず、守って休む'}過ごし方がいちばん合っています。</Text>
          <Premium id="breakdown" lines={8}><View style={{ gap: 10 }}>
          <Text style={[S.kicker, { marginTop: 6 }]}>{dayWord}、あなたの海に効いていること</Text>
          {reading.chosen.ranked.map(factor => <View key={factor.id} style={styles.factorRow}>
            <Text style={[styles.factorSide, { color: factor.side === '追い風' ? '#b6dfc4' : factor.side === '向かい風' ? '#e3af92' : C.muted }]}>{factor.side}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.factorLabel}>{factor.label}</Text>
              <Text style={S.tiny}>{factor.fact}</Text>
            </View>
          </View>)}
          </View></Premium>
        </View>
        {!!events.length && <Text style={S.tiny}>{dayWord}の暦のしるし　<Text style={{ color: C.gold, fontWeight: '800' }}>{events.join('　/　')}</Text></Text>}
      </Scene>

      <Scene index={1} color={fortune.best.color} kicker="仕事・恋愛・金運・健康" title={'いちばんは「' + fortune.best.label + '」'} lead={'4つのうち、' + fortune.best.label + 'がいちばん輝く日。好調度の高さで、得意と不得意が分かります。'} next="三つの潮が重なる">
        <FortuneAreas fortune={fortune} dayWord={dayWord} hideSea />
      </Scene>

      <Scene index={2} color={tierColors[reading.layers.year]} kicker="年・月・日" title={'年は' + tiers[reading.layers.year] + '、月は' + tiers[reading.layers.block]} lead={isLocked('layers', plan) ? undefined : reading.layers.text} next={dayWord + 'のお守り'}>
        <LayeredReading reading={reading} isToday={isToday}>
          <Text style={S.tiny}>次の潮替わり　{dateKey(next.date)} ／ あと{next.days}日</Text>
        </LayeredReading>
        <TideFlow profile={profile} context={c} showCalendar={openCalendar} />
      </Scene>

      <Scene index={3} color={fortune.lucky.color.hex} kicker="ラッキーカラー・方角・時間" title={fortune.lucky.color.name + 'を、身につけて'} lead={isLocked('lucky', plan) ? undefined : '方角は' + fortune.lucky.direction + '、いい時間は' + fortune.lucky.time + '。'} next="月と潮">
        <LuckyCard fortune={fortune} dayWord={dayWord} />
      </Scene>

      <Scene index={4} last={!tomorrow} color="#c1d2ef" kicker={dayWord + 'の月'} title={c.moon + '・' + c.phaseTide} lead={isNewMoon ? '新月。始めたいことを、一つだけ選ぶ夜です。' : isFullMoon ? '満月。いま手元にあるものを、確かめる夜です。' : '月の形と距離が、' + dayWord + 'の潮の強さを決めています。'} next={tomorrow ? '明日の潮' : undefined}>
        {moonCard}
        <ReadingReasons reading={reading} />
      </Scene>

      {tomorrow && <Scene index={5} last color={['#efd393', '#b6dfc4', '#c1d2ef', '#ff5a4d', '#e0245e'][tomorrow.level]} kicker="予告" title="明日の潮は……">
        <Premium id="tomorrow" lines={9}><TomorrowCard tomorrow={tomorrow} /></Premium>
      </Scene>}
    </View>
    </>}

    {view === 'result' && openReading && <Pressable accessibilityRole="button" onPress={openReading} {...ui('tap', { skin: 'door' })} style={({ pressed }) => [styles.readingDoor, glow(tierColor), { borderColor: tierColor }, pressed && { opacity: .8 }]}>
      <Text style={[S.kicker, { color: tierColor }]}>{dayWord}の鑑定</Text>
      <Text style={styles.readingDoorTitle}>{dayWord}の詳しい鑑定</Text>
      <Text style={S.tiny}>仕事・恋愛・金運・健康、ラッキー、明日の潮まで</Text>
      <View style={[styles.readingDoorButton, { backgroundColor: tierColor }]}>
        <Text style={styles.readingDoorButtonText}>タップして読む</Text>
        <Text style={styles.readingDoorButtonText}>›</Text>
      </View>
    </Pressable>}

    {view === 'result' && resident && <View key={'type-' + activeId} style={styles.typeSection}>
      <View style={[S.card, glow(SEASON[profile.t.mod].col), styles.typeHero]}>
        <View style={styles.typeTop}>
          <View style={[styles.portrait, { borderColor: SEASON[profile.t.mod].col, backgroundImage: `radial-gradient(circle at 50% 42%, #f4f8ff 0%, ${SEASON[profile.t.mod].col}aa 70%, ${SEASON[profile.t.mod].col}66 100%)` } as object]}>
            <Image source={residentArt[residentIndex(profile.t)]} accessible={false} style={styles.portraitImg} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <Text style={[S.kicker, { color: SEASON[profile.t.mod].col }]}>あなたのタイプ　{labelOf(profile.t)}</Text>
            <Text accessibilityRole="header" style={styles.typeTitle}>{resident.band}</Text>
            <Text style={styles.typeSub}>{resident.subtitle}</Text>
          </View>
        </View>
        <Text style={styles.typeHook}>{resident.hook}</Text>
        <Text style={styles.detail}>{colorRuns(resident.inner, typeTextMarks(resident.inner)).map((run, k) => <Text key={k} style={run.color ? { color: run.color, fontWeight: '800' } : undefined}>{run.text}</Text>)}</Text>
      </View>
      <TypeFortunes entry={resident} />
      <TypeTraits entry={resident} />
      {(homecoming || revisit || currentQuestion) && <View style={S.stack}>
        {homecoming && <Card>
          <TermText id="帰郷の年" style={S.h3} />
          <Gloss style={S.body}>{(c.solarYear - 12) + '年と同じ海流が巡っています。'}</Gloss>
          <Button quiet onPress={() => openHomecoming(c.solarYear - 12)}>{(c.solarYear - 12) + '年の海と記録を見る'}</Button>
        </Card>}
        {revisit && previous && <Card>
          <Text style={S.kicker}>{previous.title}</Text>
          <Text style={S.h3}>{revisit.question}</Text>
          <Button quiet onPress={() => openQuestion(revisit.id)}>問いを読み直す</Button>
        </Card>}
        {currentQuestion && <SelectedQuestionReading question={currentQuestion.question} profile={profile} />}
      </View>}
      <Button quiet onPress={() => setShowName(!showName)}>{showName ? '名札の決まり方を閉じる' : '名札の決まり方を詳しく見る'}</Button>
      {showName && <NameReadingDetails profile={profile} />}
    </View>}

    <Text style={S.h2}>次はどうする？</Text>
    <NextLinks items={[
      { icon: '💭', label: '今の気持ちに近い問いを読む', hint: '悩みから選べます', onPress: openQuestions },
      { icon: '📊', label: 'この日の160名札の順位', hint: '全タイプの中での位置', onPress: () => ranks(date) },
      { icon: '🖼️', label: '潮札を画像で共有', onPress: shareTideCard },
    ]} />
    <View style={S.row}>
      <Tile source={currents[c.outer]} subtitle="今年の海流" title={OUTER[c.outer].n} onPress={() => openCalendar(date, 'current')} />
      <Tile source={stages[stageIndex]} subtitle="今の海況" title={STAGES[stageIndex].n} onPress={() => openCalendar(date, 'stage')} />
    </View>
    <View style={S.row}><Tile source={scenes[0]} subtitle="潮環神話" title="見られなかった海" onPress={goMyth} /></View>
  </View>;
}

function Door({ fill, color, big, badge, kicker, title, hint, cta, onPress, art }: {
  fill?: boolean; color: string; big?: boolean; badge?: string; kicker: string; title: string; hint: string; cta: string; onPress: () => void; art: ReactNode;
}) {
  return <Pressable accessibilityRole="button" onPress={onPress} {...ui('tap', { skin: 'door' })} style={({ pressed }) => [styles.door, fill && { flex: 1 }, glow(color), { borderColor: color, minHeight: big ? 210 : 150 }, pressed && { opacity: .8 }]}>
    <View style={{ flex: 1, gap: 6, justifyContent: 'center' }}>
      {badge && <View {...ui('badge')} style={[styles.badge, { backgroundColor: color }]}><Text style={styles.badgeText}>{badge}</Text></View>}
      <Text style={[S.kicker, { color }]}>{kicker}</Text>
      <Text style={[styles.doorTitle, big && { fontSize: 28, lineHeight: 36 }]}>{title}</Text>
      <Text style={S.body}>{hint}</Text>
      <View {...({ dataSet: { ui: 'gold' } } as object)} style={[styles.cta, { backgroundColor: color }]}><Text style={styles.ctaText}>{cta}　›</Text></View>
    </View>
    {art}
  </Pressable>;
}

function ReadingReasons({ reading }: { reading: Reading }) {
  const [showScore, setShowScore] = useState(false);
  const { context: c, row, personal, personalRank, force, fivePhase } = reading;
  const { p, t } = row;
  const season = SEASON[t.mod];
  const stageIndex = stageFor(c, t);
  const factors = [
    { title: '自分の海の時計（海況）', score: p.base, note: STAGES[stageIndex].n + '：' + STAGES[stageIndex].d + '。同じ海況でも、いつ来るか・どれだけ効くかは、人ごとに違います。' },
    { title: '季節 × 月の形', score: p.moon, note: season.n + 'は' + season.moon + 'に力が出ます。今日の月は「' + c.moon + '」。深さが得意な月相を少しずらします。' },
    { title: '深さ × 月の距離', score: p.depth, note: '今日の月は約' + (c.dist / 10000).toFixed(1) + '万km。深い名札は近い月、浅い名札は遠い月の潮に乗りやすくなります。' },
    { title: '月の五行 × 季節型', score: p.aff, note: 'この月の月令は' + FIVE_PHASES[fivePhase.month].name + 'で、季節の型との関係は「' + fivePhase.monthRelation.kind + '」です。' },
    { title: '季節 × 年の干支五行', score: p.comp, note: c.yearPillar + '年の年干は' + c.yearPolarity + 'の' + FIVE_PHASES[fivePhase.year].name + '（' + fivePhase.yearRelation.kind + '）、年支は' + FIVE_PHASES[fivePhase.yearBranch].name + '（' + fivePhase.yearBranchRelation.kind + '）。' + (t.minus ? '「−」の名札では関係の向きが反転します。' : '') },
    ...(t.minus ? [{ title: '「−」の向かい風', score: p.hw, note: '向かい風体質にかかる補正です。' }] : []),
    ...(t.A ? [{ title: 'A（渦）× 月の距離', score: p.vor, note: '月が近いほど、渦の力が強く表れます。' }] : []),
    { title: '日の干支 × 名札の波', score: p.day, note: c.dayPillar + '日の日干は' + c.dayPolarity + 'の' + FIVE_PHASES[fivePhase.day].name + '。季節の型との関係は「' + fivePhase.dayRelation.kind + '」で、12の地支をめぐる日の波は「' + STAGES[p.dpos].n + '」です。' },
  ];

  return <View style={S.stack}>
    <Text accessibilityRole="header" style={S.kicker}>鑑定の根拠</Text>
    <Text style={S.h2}>二つの力と、点数の内訳</Text>
    <Meter title="自分が進む" value={force.go} caption={force.go >= .5 ? '好機' : '控えめ'} />
    <Meter title="周りを変える" value={force.change} color="#a8c4f0" caption={force.change >= .5 ? '届きやすい' : '控えめ'} delay={220} />
    <Button quiet onPress={() => setShowScore(!showScore)}>{showScore ? '点数の内訳を閉じる' : '順位の計算を、点数の内訳まで見る'}</Button>
    {showScore && factors.map(({ title, score, note }) => <View key={title} style={styles.factor}>
      <View style={S.between}><Text style={S.h3}>{title}</Text><Text style={[S.tiny, { color: score < 0 ? '#efb2b0' : C.gold }]}>{score > 0 ? '+' : ''}{score.toFixed(1)}点</Text></View>
      <Gloss style={S.body}>{note}</Gloss>
    </View>)}
    {showScore && <Text style={S.h3}>名札 {row.score.toFixed(1)}点　／　全体平均 {reading.mean.toFixed(1)}点</Text>}
    {showScore && <Text style={S.body}>あなた個人の日の海は「{DAY_STAGES[personal.pos].n}」。誕生日と総画数から読んだ補正{personal.delta >= 0 ? '+' : ''}{personal.delta.toFixed(1)}点{personal.ret ? '（帰郷の年の加点を含む）' : ''}{t.A ? 'と、Aの渦による振れ幅' : ''}を重ねると、{personalRank}位相当です。</Text>}
  </View>;
}


const styles = StyleSheet.create({
  door: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderRadius: 24, padding: 18, overflow: 'hidden' },
  doorTitle: { color: C.ink, fontSize: 22, lineHeight: 30, fontWeight: '800' },
  doorIcon: { fontSize: 64, lineHeight: 76 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
  badgeText: { color: C.dark, fontSize: 12, fontWeight: '800' },
  cta: { alignSelf: 'flex-start', paddingHorizontal: 18, paddingVertical: 11, borderRadius: 14, marginTop: 4 },
  ctaText: { color: C.dark, fontSize: 16, fontWeight: '800' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, borderWidth: 1.5, borderColor: '#9fd8c7', backgroundColor: '#12303a' },
  small: { flex: 1, padding: 14, gap: 4, minHeight: 100 },
  smallIcon: { fontSize: 26 },
  hero: { borderWidth: 1, borderColor: '#4c5271', borderRadius: 22, padding: 18, gap: 12, backgroundColor: '#141e37' },
  welcome: { color: C.ink, fontSize: 32, lineHeight: 44, fontWeight: '800' },
  poster: { borderWidth: 3, borderRadius: 28, padding: 18, gap: 10, overflow: 'hidden', backgroundColor: '#141e37' },
  plate: { color: C.ink, fontSize: 58, lineHeight: 66, fontFamily: display, textAlign: 'center' },
  todayHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 },
  rule: { flex: 1, height: 2, borderRadius: 1, opacity: 0.6 },
  todayLabel: { fontSize: 14, fontWeight: '900', letterSpacing: 1 },
  tag: { marginTop: 4, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14, borderWidth: 1, backgroundColor: '#0f1830' },
  tagText: { color: C.ink, fontSize: 13, fontWeight: '800' },
  typeName: { color: C.ink, fontSize: 20, lineHeight: 28, textAlign: 'center', fontFamily: rounded, fontWeight: '900' },
  tier: { fontSize: 40, lineHeight: 48, fontFamily: display },
  rankLine: { color: C.muted, fontSize: 18, fontWeight: '800' },
  rankNum: { fontSize: 30, fontWeight: '800' },
  line: { color: C.ink, fontSize: 21, lineHeight: 32, fontFamily: rounded, fontWeight: '700', textAlign: 'center' },
  tierIcon: { fontSize: 34, lineHeight: 42 },
  action: { gap: 4, padding: 14, borderRadius: 16, backgroundColor: '#0f1830', borderWidth: 1, borderColor: C.line },
  actionText: { color: C.ink, fontSize: 19, lineHeight: 28, fontWeight: '800' },
  factor: { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8, gap: 3 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  readingHero: { alignItems: 'center', gap: 6, paddingTop: 20, paddingBottom: 8 },
  readingTier: { fontSize: 56, lineHeight: 70, fontFamily: display, fontWeight: '400', letterSpacing: 4, textAlign: 'center' },
  readingRank: { color: C.muted, fontSize: 20, fontWeight: '800', textAlign: 'center' },
  readingLine: { color: C.ink, fontSize: 22, lineHeight: 36, fontFamily: rounded, fontWeight: '800', textAlign: 'center', paddingHorizontal: 8, marginTop: 6 },
  readingDoor: { borderWidth: 1.5, borderRadius: 22, padding: 18, gap: 4, alignItems: 'center' },
  readingDoorButton: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 22, borderRadius: 999 },
  readingDoorButtonText: { color: '#10213f', fontSize: 16, fontWeight: '900' },
  readingDoorTitle: { color: C.ink, fontSize: 20, lineHeight: 30, fontFamily: rounded, fontWeight: '900', textAlign: 'center' },
  bookHead: { alignItems: 'center', gap: 2, paddingTop: 14, paddingBottom: 6 },
  bookTitle: { color: C.ink, fontSize: 30, lineHeight: 42, fontFamily: rounded, fontWeight: '900', letterSpacing: 4 },
  detail: { color: C.text, fontSize: 17, lineHeight: 31, ...({ textShadow: '0 1px 3px rgba(8, 12, 26, .85)' } as object) },
  typeSection: { gap: 12 },
  typeHero: { padding: 16, gap: 12 },
  typeTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  portrait: { width: 84, height: 84, borderRadius: 42, borderWidth: 2, overflow: 'hidden', backgroundColor: '#0f1830' },
  portraitImg: { width: '100%', height: '100%' } as never,
  typeTitle: { color: C.ink, fontSize: 26, lineHeight: 34, fontFamily: rounded, fontWeight: '900' },
  typeSub: { color: C.ink, fontSize: 17, lineHeight: 24, fontWeight: '800', opacity: .9 },
  typeHook: { color: C.ink, fontSize: 17, lineHeight: 29, fontFamily: rounded, fontWeight: '700' },
  reason: { gap: 4, padding: 12, borderRadius: 14, backgroundColor: '#111a31', borderWidth: 1, borderColor: C.line },
  factorRow: { flexDirection: 'row', gap: 10, paddingVertical: 4 },
  factorSide: { width: 52, fontSize: 12, fontWeight: '900', paddingTop: 2 },
  factorLabel: { color: C.ink, fontSize: 14, fontWeight: '800' },
});
