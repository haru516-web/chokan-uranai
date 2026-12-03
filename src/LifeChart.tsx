import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { dateKey, tierColors, tiers, type Profile } from './domain';
import { TideMarks } from './ResidentCard';
import { ctxFor, labelOf, OUTER, STAGES } from './scoring';
import { Button, C, Card, Chip, Chips, Heading, S, Section } from './ui';
import { findQuestion, nextTideChange, ownResident, periodFor, type SavedQuestion } from './voyage';

const months = Array.from({ length: 12 }, (_, i) => i + 1);
const blockLabels = ['1〜4月', '5〜8月', '9〜12月'];

export function LifeChart({ today, profile, questionId, initialYear, create, calendar, showToday }: {
  today: Date; profile: Profile | null; questionId?: string; create: () => void; calendar?: () => void;
  showToday: () => void;
}) {
  const thisYear = today.getUTCFullYear();
  const thisMonth = today.getUTCMonth() + 1;
  const [year, setYear] = useState(initialYear ?? (questionId ? thisYear - 1 : thisYear));
  const [month, setMonth] = useState<number | null>(null);
  const years = Array.from({ length: 13 }, (_, i) => initialYear ? thisYear - 12 + i : thisYear - i);
  const question = findQuestion(questionId);
  const period = profile && periodFor(year, profile.t);
  const currentPeriod = profile && periodFor(thisYear, profile.t);
  const selectedMonth = month ?? 1;
  const context = ctxFor(new Date(Date.UTC(year, selectedMonth - 1, 1)));
  const selectedBlock = Math.floor((selectedMonth - 1) / 4);
  const next = nextTideChange(today);

  function chooseYear(nextYear: number) {
    setYear(nextYear);
    setMonth(null);
  }

  return <View style={S.stack}>
    <Heading tag="人生の海図" title={question ? 'あなたが、その問いを強く感じたのはいつですか。' : '通ってきた海を振り返る'}
      body="過去12年の海流を、年ごとに選んで読めます。年の下の帯は、四か月ごとに変わる海況です。" />
    {question && <Card><Text style={S.kicker}>{question.id}　問いを重ねる</Text><Text style={S.h3}>{question.question}</Text></Card>}
    {!profile && <Card><Text style={S.body}>潮札をつくると、同じ時期をあなたの名札で読めます。</Text><Button quiet onPress={create}>私の潮札をひらく</Button></Card>}
    <View style={S.between}>
      <Text style={S.h3}>年を選ぶ</Text>
      <Chip active={year === thisYear} onPress={() => chooseYear(thisYear)}>今年へ</Chip>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ gap: 8, paddingBottom: 8 }}>
      {years.map(y => {
        const tide = profile && periodFor(y, profile.t);
        const names = blockLabels.map((_, i) => STAGES[ctxFor(new Date(Date.UTC(y, i * 4, 1))).stage].n);
        return <Pressable key={y} onPress={() => chooseYear(y)} accessibilityRole="button" accessibilityState={{ selected: year === y }}
          accessibilityLabel={`${y}年、${names.join('、')}`} style={[S.card, styles.year, year === y && styles.selected]}>
          <Text style={S.h3}>{y}</Text>
          <Text numberOfLines={1} style={S.tiny}>{OUTER[ctxFor(new Date(Date.UTC(y, 0, 1))).outer].n}</Text>
          <View style={styles.band}>
            {names.map((name, i) => <View key={name} style={[styles.stripe, { backgroundColor: tide ? tierColors[tide.blocks[i].level] : [C.aqua, C.line, C.gold][i] }]} />)}
          </View>
        </Pressable>;
      })}
    </ScrollView>
    <Card>
      <Text style={S.kicker}>{year}年の海流</Text>
      <Text style={S.h2}>{OUTER[context.outer].n}{period ? ' ／ ' + tiers[period.level] : ''}</Text>
      <Text style={S.body}>{OUTER[context.outer].th}の年。{OUTER[context.outer].d}。</Text>
      {blockLabels.map((label, i) => {
        const stage = STAGES[ctxFor(new Date(Date.UTC(year, i * 4, 1))).stage];
        const canSelect = year < thisYear || i * 4 + 1 <= thisMonth;
        return <Chip key={label} active={month !== null && selectedBlock === i} onPress={canSelect ? () => setMonth(i * 4 + 1) : undefined}>
          {label + '　' + stage.n + (period ? ' ／ ' + tiers[period.blocks[i].level] : '')}
        </Chip>;
      })}
      {currentPeriod && year !== thisYear && <Text style={S.tiny}>今は {currentPeriod.current.n} ／ {tiers[currentPeriod.level]}。現在の海況は {currentPeriod.blocks[Math.floor(today.getUTCMonth() / 4)].stage.n} です。</Text>}
    </Card>
    <Card>
      <Text style={S.h3}>その頃の海を読む</Text>
      <Chips>{months.filter(m => year < thisYear || m <= thisMonth).map(m =>
        <Chip key={m} active={month === m} onPress={() => setMonth(m)}>{m + '月'}</Chip>,
      )}</Chips>
      {month !== null && <>
        <Text style={S.h2}>{year}年{month}月 · {STAGES[context.stage].n}</Text>
        <Text style={S.body}>{STAGES[context.stage].d}。</Text>
        {profile && <>
          <Text style={S.body}>この象徴で読み直すなら、{ownResident(profile).band}（名札 {labelOf(profile.t)}）にとって、年の海は「{tiers[period!.level]}」、この四か月は「{tiers[period!.blocks[selectedBlock].level]}」です。</Text>
          <TideMarks profile={profile} />
        </>}
        <Text style={S.tiny}>海流と海況は、当時の出来事を振り返るための創作占いの象徴です。</Text>
      </>}
    </Card>
    {calendar && <Button quiet onPress={calendar}>潮環の暦と次の節目を見る</Button>}
    <Text style={S.tiny}>次の潮替わり　{dateKey(next.date)} ／ あと{next.days}日</Text>
    {question && <><Text style={S.body}>問いを解決できなくても、見え方は変わるかもしれません。</Text><Button quiet onPress={showToday}>今日の海へ</Button></>}
  </View>;
}

export function QuestionTrail({ id, saved, reopen, compare, remove }: {
  id: string; saved: SavedQuestion[]; reopen: () => void; compare: () => void;
  remove: (day: string) => void;
}) {
  const question = findQuestion(id);
  if (!question) return null;
  const dates = saved.filter(entry => entry.id === id);

  return <View style={S.stack}>
    <Heading tag="同じ問いの航跡" title={question.question} />
    <Button onPress={reopen}>問いをもう一度読む</Button>
    <Button quiet onPress={compare}>あの頃の海と比べる</Button>
    <Section title="この問いを残した日" />
    {dates.length === 0 && <Text style={S.body}>保存した日はまだありません。</Text>}
    {dates.map(entry => <Card key={entry.day}>
      <Text style={S.h3}>{entry.day}</Text>
      <Chip onPress={() => remove(entry.day)}>この日の保存を取り消す</Chip>
    </Card>)}

  </View>;
}

const styles = StyleSheet.create({
  year: { width: 94, minHeight: 82, padding: 9, gap: 3 },
  selected: { borderColor: C.gold, backgroundColor: C.raised },
  band: { flexDirection: 'row', gap: 2, marginTop: 4 },
  stripe: { flex: 1, height: 4, borderRadius: 2 },
});
