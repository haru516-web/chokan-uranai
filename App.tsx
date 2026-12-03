import { useEffect, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { AppState, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { harbor, seal } from './src/art';
import { blankInputs, dateKey, jstToday, makeProfile, validate, type Inputs } from './src/domain';
import { LifeChart, QuestionTrail } from './src/LifeChart';
import { ProfileForm } from './src/ProfileForm';
import { PairReading } from './src/PairReading';
import { QuestionAnswer, QuestionSea } from './src/Questions';
import { ShareTideCard } from './src/ResidentCard';
import { Today } from './src/Today';
import { TypeReading } from './src/TypeReading';
import { NativeTarot, type SavedTarotDraw } from './src/NativeTarot';
import { findTarot } from './src/tarotDeck';
import { Atlas, Calendar, Chapter, Myth, Ranking, Resident } from './src/screens';
import { C, S } from './src/ui';
import { findQuestion, type SavedQuestion } from './src/voyage';

const tabs = [
  { id: 'today', label: '占い', mark: '☾', accent: '#eacc8c' },
  { id: 'reading', label: '鑑定', mark: '✺', accent: '#f2b49a' },
  { id: 'tarot', label: 'タロット', mark: '✧', accent: '#c9a8f0' },
  { id: 'match', label: '相性', mark: '♡', accent: '#f0a8c0' },
  { id: 'chart', label: '人生', mark: '◈', accent: '#f0b48f' },
  { id: 'atlas', label: '図鑑', mark: '✦', accent: '#d6a8e8' },
] as const;
type VisibleTab = typeof tabs[number]['id'];
type Tab = VisibleTab | 'questions';
const tabIds: Tab[] = ['today', 'reading', 'tarot', 'match', 'chart', 'atlas', 'questions'];
type Detail =
  | { kind: 'profile'; questionId?: string }
  | { kind: 'question'; id: string; personal?: boolean }
  | { kind: 'compare'; id: string }
  | { kind: 'homecoming'; year: number }
  | { kind: 'trail'; id: string }
  | { kind: 'share' }
  | { kind: 'calendar'; date?: Date; mode?: 'current' | 'stage' }
  | { kind: 'myth' }
  | { kind: 'pair' }
  | { kind: 'resident'; index: number }
  | { kind: 'chapter'; index: number }
  | { kind: 'rank'; date: Date };

type Saved = { inputs: Inputs | null; notes: { day: string; text: string }[]; favorites: number[]; read: number[]; questions: SavedQuestion[]; tarotDraw: SavedTarotDraw | null; tarotLog: SavedTarotDraw[]; readingDay: string | null };
const empty: Saved = { inputs: null, notes: [], favorites: [], read: [], questions: [], tarotDraw: null, tarotLog: [], readingDay: null };
const storageKey = 'chokan/v1';
let pendingSave: Promise<void> = Promise.resolve();

export default function App() {
  return <SafeAreaProvider><Voyage /></SafeAreaProvider>;
}

function Voyage() {
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [stored, setStored] = useState<Saved>(empty);
  const [inputs, setInputs] = useState<Inputs | null>(null);
  const [today, setToday] = useState(jstToday);
  const [tab, setTab] = useState<Tab>('today');
  const activeTab: VisibleTab = tab === 'questions' ? 'today' : tab;
  const [visitedTabs, setVisitedTabs] = useState<Set<Tab>>(() => new Set<Tab>(['today']));
  const [path, setPath] = useState<Detail[]>([]);
  const [todayVisit, setTodayVisit] = useState(0);
  const [selectedQuestionId, setSelectedQuestionId] = useState<string>();
  const detail = path[path.length - 1];
  const profile = inputs ? makeProfile(inputs) : null;
  const selectedQuestion = findQuestion(selectedQuestionId);
  const day = dateKey(today);

  useEffect(() => {
    if (!ready || tab !== 'reading' || detail || !profile || stored.readingDay === day) return;
    setStored(previous => previous.readingDay === day ? previous : { ...previous, readingDay: day });
  }, [ready, tab, detail, !!profile, stored.readingDay, day]);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(storageKey).then(raw => {
      if (!mounted || !raw) return;
      const data: Saved = { ...empty, ...JSON.parse(raw) };
      if (data.inputs && validate(data.inputs)) data.inputs = null;
      setStored(data);
      setInputs(data.inputs);
      if (data.inputs) setTab('today');
    }).catch(() => { if (mounted) setStorageError(true); })
      .finally(() => { if (mounted) setReady(true); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!ready || stored === empty) return;
    pendingSave = pendingSave.catch(() => {}).then(() => AsyncStorage.setItem(storageKey, JSON.stringify(stored)));
    pendingSave.then(() => setStorageError(false), () => setStorageError(true));
  }, [stored, ready]);

  useEffect(() => {
    const refresh = () => setToday(previous => {
      const next = jstToday();
      return next.getTime() === previous.getTime() ? previous : next;
    });
    const timer = setInterval(refresh, 30_000);
    const subscription = AppState.addEventListener('change', refresh);
    return () => { clearInterval(timer); subscription.remove(); };
  }, []);

  function go(next: Tab) {
    setPath([]);
    setTab(next);
    setVisitedTabs(previous => previous.has(next) ? previous : new Set(previous).add(next));
    if (Platform.OS === 'ios') void Haptics.selectionAsync().catch(() => {});
  }
  function drawTarot(cardId: string) {
    const drawDay = dateKey(jstToday());
    setStored(previous => {
      const alreadyDrawn = previous.tarotDraw?.day === drawDay && !!findTarot(previous.tarotDraw.cardId);
      if (alreadyDrawn || !findTarot(cardId)) return previous;
      const entry = { day: drawDay, cardId };
      return { ...previous, tarotDraw: entry, tarotLog: [...previous.tarotLog.filter(item => item.day !== drawDay), entry].slice(-400) };
    });
  }
  const open = (next: Detail) => setPath(previous => [...previous, next]);
  const back = () => setPath(previous => previous.slice(0, -1));
  const openResident = (index: number) => open({ kind: 'resident', index });
  const openChapter = (index: number) => open({ kind: 'chapter', index });
  const editProfile = () => open({ kind: 'profile' });
  const openRanking = (date: Date) => open({ kind: 'rank', date });
  const openQuestion = (id: string, personal = false) => open({ kind: 'question', id, personal });
  const openCalendar = (date?: Date, mode?: 'current' | 'stage') => open({ kind: 'calendar', date, mode });
  const openMyth = () => open({ kind: 'myth' });
  const openTrail = (id: string) => open({ kind: 'trail', id });
  const compare = (id: string) => open({ kind: 'compare', id });

  function removeQuestion(id: string, day: string) {
    setStored(previous => ({ ...previous, questions: previous.questions.filter(entry => entry.id !== id || entry.day !== day) }));
  }

  function toggleQuestion(id: string) {
    setStored(previous => ({
      ...previous,
      questions: previous.questions.some(entry => entry.id === id && entry.day === day)
        ? previous.questions.filter(entry => entry.id !== id || entry.day !== day)
        : [{ id, day }, ...previous.questions],
    }));
  }

  function saveProfile(next: Inputs, remember: boolean, questionId?: string) {
    setInputs(next);
    setStored(previous => ({ ...previous, inputs: remember ? next : null }));
    setSelectedQuestionId(questionId);
    setTodayVisit(previous => previous + 1);
    setPath([]);
    const returnTab = tab === 'reading' ? 'reading' : 'today';
    setTab(returnTab);
    setVisitedTabs(previous => previous.has(returnTab) ? previous : new Set(previous).add(returnTab));
    if (Platform.OS === 'ios') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }

  const screens = {
    today: <TypeReading profile={profile} create={editProfile} openQuestions={() => go('questions')}
      forget={() => { setInputs(null); setSelectedQuestionId(undefined); setStored(previous => ({ ...previous, inputs: null })); }}
      shareTideCard={() => open({ kind: 'share' })} selectedQuestion={selectedQuestion ? { question: selectedQuestion } : undefined} />,
    reading: <Today key={'reading-' + todayVisit} today={today} profile={profile} goMyth={openMyth} openCalendar={openCalendar} create={editProfile}
      ranks={openRanking} questions={stored.questions}
      openQuestion={id => openQuestion(id, true)} openQuestions={() => go('questions')}
      shareTideCard={() => open({ kind: 'share' })}
      selectedQuestion={selectedQuestion ? {
        question: selectedQuestion,
        saved: stored.questions.some(entry => entry.id === selectedQuestion.id && entry.day === day),
        toggle: () => toggleQuestion(selectedQuestion.id),
        compare: () => compare(selectedQuestion.id),
      } : undefined}
      openHomecoming={() => open({ kind: 'homecoming', year: today.getUTCFullYear() - 12 })} />,
    tarot: <NativeTarot today={today} savedDraw={stored.tarotDraw} log={stored.tarotLog} onDraw={drawTarot}
      profile={profile} create={editProfile} />,
    match: <PairReading profile={profile} />,
    chart: <LifeChart today={today} profile={profile} create={editProfile} calendar={() => openCalendar()}
      showToday={() => go('today')} />,
    atlas: <Atlas profile={profile} favorites={stored.favorites} open={openResident} myth={openMyth} pair={() => go('match')} />,
    questions: <QuestionSea open={openQuestion} create={profile ? undefined : editProfile} />,
  } satisfies Record<Tab, ReactNode>;

  function detailBody(detail: Detail) {
    switch (detail.kind) {
      case 'profile':
        return <ProfileForm title="あなたの海を、ひらきます。" initial={inputs ?? blankInputs} persist={!!stored.inputs}
          onSubmit={(next, remember) => saveProfile(next, remember, detail.questionId)} />;
      case 'question': {
        const question = findQuestion(detail.id);
        return question && <QuestionAnswer question={question} profile={profile} today={today} personal={!!detail.personal && !!profile}
          saved={stored.questions.some(entry => entry.id === question.id && entry.day === day)} toggle={() => toggleQuestion(question.id)}
          readOwn={() => profile ? openQuestion(question.id, true) : open({ kind: 'profile', questionId: question.id })}
          browse={() => go('questions')} history={() => compare(question.id)} showToday={() => go('reading')} />;
      }
      case 'compare':
        return <LifeChart today={today} profile={profile} questionId={detail.id} create={() => open({ kind: 'profile', questionId: detail.id })}
          showToday={() => go('today')} />;
      case 'homecoming':
        return <LifeChart today={today} profile={profile} initialYear={detail.year} create={editProfile}
          showToday={() => go('today')} />;
      case 'trail':
        return <QuestionTrail id={detail.id} saved={stored.questions}
          reopen={() => openQuestion(detail.id)} compare={() => compare(detail.id)} remove={day => removeQuestion(detail.id, day)} />;
      case 'share':
        return profile && <ShareTideCard profile={profile} />;
      case 'calendar':
        return <Calendar today={today} profile={profile} initial={detail.date ? { date: detail.date, mode: detail.mode ?? 'current' } : undefined} />;
      case 'myth':
        return <Myth open={openChapter} read={stored.read} />;
      case 'resident': {
        const { index } = detail;
        return <Resident index={index} profile={profile} favorite={stored.favorites.includes(index)}
          toggle={() => setStored(previous => ({
            ...previous,
            favorites: previous.favorites.includes(index) ? previous.favorites.filter(id => id !== index) : [...previous.favorites, index],
          }))} />;
      }
      case 'chapter': {
        const { index } = detail;
        return <Chapter index={index} read={stored.read.includes(index)} open={openChapter}
          done={() => setStored(previous => previous.read.includes(index) ? previous : { ...previous, read: [...previous.read, index] })} />;
      }
      case 'pair':
        return <PairReading profile={profile} />;
      case 'rank':
        return <Ranking date={detail.date} profile={profile} />;
    }
  }
  return <SafeAreaView style={layout.root} edges={['top', 'bottom', 'left', 'right']}>
    <StatusBar style="light" />
    {Platform.OS === 'web' && <Image source={harbor} style={[StyleSheet.absoluteFill, { opacity: 0.18 }]} contentFit="cover" />}
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={layout.frame}>
      <View style={layout.header}>
        {detail
          ? <Pressable accessibilityRole="button" accessibilityLabel="前の画面に戻る" onPress={back} style={layout.back}>
            <Text style={layout.brand}>‹ 戻る</Text>
          </Pressable>
          : <View style={S.row}>
            <Image source={seal} style={{ width: 35, height: 35, borderRadius: 10 }} />
            <Text style={layout.brand}>潮環占い</Text>
          </View>}
        <Text style={[S.kicker, { color: C.aqua }]}>潮の羅針盤</Text>
      </View>
      {storageError && <Text accessibilityRole="alert" style={[S.tiny, layout.error]}>端末の保存領域にアクセスできませんでした。この画面で続けられます。</Text>}
      {ready ? <>
        {tabIds.map(screen => visitedTabs.has(screen) && <ScrollView key={screen} style={[layout.scroll, (detail || tab !== screen) && layout.hidden]} contentContainerStyle={layout.content}
          keyboardShouldPersistTaps="handled">
          {screens[screen]}
        </ScrollView>)}
        {path.map((entry, index) => <ScrollView key={entry.kind + index}
          style={[layout.scroll, index !== path.length - 1 && layout.hidden]} contentContainerStyle={layout.content}
          keyboardShouldPersistTaps="handled">
          {detailBody(entry)}
        </ScrollView>)}
      </> : <View style={[layout.scroll, layout.content]}><Text style={S.body}>海図をひらいています…</Text></View>}
      <View accessibilityRole="tablist" style={layout.nav}>
        {tabs.map(item => {
          const active = activeTab === item.id;
          const unread = item.id === 'reading' && !active && !!profile && stored.readingDay !== day;
          return <Pressable key={item.id} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => go(item.id)}
            style={({ pressed }) => [layout.navItem, active && { backgroundColor: item.accent + '20' }, pressed && { opacity: 0.65 }]}>
            {unread && <View pointerEvents="none" style={stored.readingDay === null ? layout.newBadge : layout.dotBadge}>
              {stored.readingDay === null && <Text style={layout.newText}>NEW</Text>}
            </View>}
            <Text aria-hidden style={[layout.mark, active && { color: item.accent }]}>{item.mark}</Text>
            <Text style={[layout.navLabel, active && { color: item.accent }]}>{item.label}</Text>
          </Pressable>;
        })}
      </View>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const layout = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.base, alignItems: 'center' },
  frame: { flex: 1, width: '100%', maxWidth: 780, backgroundColor: C.base, alignSelf: 'center' },
  header: { minHeight: 60, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomColor: C.line, borderBottomWidth: StyleSheet.hairlineWidth },
  brand: { color: C.ink, fontSize: 19, fontWeight: '800', letterSpacing: 2 },
  back: { minHeight: 44, justifyContent: 'center', paddingRight: 14 },
  scroll: { flex: 1 },
  hidden: { display: 'none' },
  content: { padding: 16, paddingBottom: 28 },
  nav: { flexDirection: 'row', gap: 1, paddingHorizontal: 4, paddingTop: 6, paddingBottom: 5, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.panel },
  navItem: { flex: 1, minWidth: 0, minHeight: 51, justifyContent: 'center', alignItems: 'center', borderRadius: 13, gap: 2, position: 'relative' },
  dotBadge: { position: 'absolute', top: 1, left: '58%', width: 9, height: 9, borderRadius: 5, backgroundColor: '#ff5a4d', zIndex: 1 },
  newBadge: { position: 'absolute', top: 0, left: '48%', paddingHorizontal: 4, borderRadius: 7, backgroundColor: '#ff5a4d', zIndex: 1 },
  newText: { color: '#fff', fontSize: 8, lineHeight: 12, fontWeight: '900' },
  mark: { color: C.aqua, fontSize: 19, lineHeight: 22 },
  navLabel: { color: C.muted, fontWeight: '700', fontSize: 10, lineHeight: 16 },
  error: { backgroundColor: '#4b2c29', padding: 8, color: C.error },
});
