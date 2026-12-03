import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { tarotBack, tarotCardArts } from './art';
import { dateKey, readDay, type Profile } from './domain';
import { findTarot, seasonOf, tarotDeck, tarotReading, tarotSpread, tarotTone, type TarotCard } from './tarotDeck';
import { Button, C, Card, Heading, S, Section } from './ui';

export type SavedTarotDraw = { day: string; cardId: string };

function TarotFront({ card }: { card: TarotCard }) {
  return <Image source={tarotCardArts[card.no]} contentFit="cover" accessible
    accessibilityLabel={'タロットカード「' + card.arcana + '」'} style={styles.frontImage} />;
}

export function NativeTarot({ today, savedDraw, log, onDraw, profile, create }: {
  today: Date;
  savedDraw: SavedTarotDraw | null;
  log: SavedTarotDraw[];
  onDraw: (cardId: string) => void;
  profile: Profile | null;
  create: () => void;
}) {
  const day = dateKey(today);
  const key = profile ? 'k' + profile.t.key : 'guest';
  const season = profile ? seasonOf(profile.t.mod) : null;
  const level = profile ? readDay(today, profile).layers.day : null;
  const selected = savedDraw?.day === day ? findTarot(savedDraw.cardId) : undefined;
  const spread = tarotSpread(day, key, [], tarotDeck.length);
  const reading = selected ? tarotReading(selected, day, key, season, level) : null;
  const appeared = useRef(new Animated.Value(0)).current;
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    if (!selected) { appeared.setValue(0); return; }
    appeared.setValue(0);
    Animated.spring(appeared, { toValue: 1, useNativeDriver: true, friction: 7, tension: 70 }).start();
  }, [selected?.id, appeared]);

  const history = [...log].filter(item => item.day !== day && findTarot(item.cardId)).reverse();
  return <View style={S.stack}>
    <Heading tag="タロット" title="今日の一枚を引く"
      body="占いをしていなくても遊べます。入力や登録は要りません。22枚の大アルカナから、気になる一枚を選んでください。" />
    <Card>
      <Text style={S.kicker}>ONE ORACLE · 今日の一枚</Text>
      <Text style={S.h2}>潮環の神様から、今日のカード</Text>
      {selected && reading ? <>
        <Animated.View style={{ alignSelf: 'center', width: '76%', maxWidth: 270, opacity: appeared,
          transform: [{ scale: appeared.interpolate({ inputRange: [0, 1], outputRange: [0.84, 1] }) }] }}>
          <TarotFront card={selected} />
        </Animated.View>
        <View style={styles.reading}>
          <Text style={[S.kicker, { textAlign: 'center' }]}>{selected.no} · {selected.en} · {selected.deity}</Text>
          <Text style={[S.h2, { textAlign: 'center' }]}>{selected.theme}</Text>
          <Text style={[S.tiny, { textAlign: 'center' }]}>{selected.keywords.join('・')}</Text>
          <Text style={S.body}>{reading.message}</Text>
          <View style={styles.action}>
            <Text style={[S.kicker, { color: C.aqua }]}>今日の小さな一手</Text>
            <Text style={S.body}>{reading.action}</Text>
          </View>
          {season !== null && level !== null ? <View style={styles.action}>
            <Text style={[S.kicker, { color: C.gold }]}>あなたの海（{['春', '夏', '秋', '冬'][season]}）では</Text>
            <Text style={S.body}>{reading.lens ?? selected.lens[season]}</Text>
            <Text style={S.tiny}>{tarotTone(level, selected.heavy)}</Text>
          </View> : <View style={styles.action}>
            <Text style={[S.kicker, { color: C.gold }]}>あなたの海で読むと、意味が加わります</Text>
            <Text style={S.body}>タイプを占うと、あなたの季節と今日の海に合わせた読みも加わります。</Text>
            <Button quiet onPress={create}>占って、この札を読み直す</Button>
          </View>}
          <Text style={[S.tiny, { textAlign: 'center' }]}>今日のカードはこの端末に保存されています。次のカードは明日引けます。</Text>
        </View>
      </> : <>
        <Text style={[S.body, { textAlign: 'center' }]}>問いをひとつ心に思い浮かべて、伏せられた札から気になる一枚を選びます。</Text>
        <View style={styles.spread}>
          {spread.map((card, index) => <Pressable key={card.id} accessibilityRole="button"
            accessibilityLabel={'カードを選ぶ（' + (index + 1) + '枚目）'} onPress={() => onDraw(card.id)}
            style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
            <Image source={tarotBack} style={styles.backArt} contentFit="cover" accessible={false} />
          </Pressable>)}
        </View>
        <Text style={[S.tiny, { textAlign: 'center' }]}>引けるのは1日1回です。今日の一枚は、あとから何度でも読み返せます。</Text>
      </>}
    </Card>
    {!!history.length && <View style={S.stack}>
      <Section title="これまでに引いたカード" note="この端末に残したカードを読み返せます。" />
      <Button quiet onPress={() => setShowHistory(value => !value)}>{showHistory ? '履歴を閉じる' : '過去のカードを開く（' + history.length + '枚）'}</Button>
      {showHistory && history.slice(0, 12).map(item => {
        const card = findTarot(item.cardId);
        return card && <View key={item.day} style={styles.historyRow}>
          <Text style={[S.kicker, { width: 92 }]}>{item.day}</Text>
          <Text style={[S.h3, { flex: 1 }]}>{card.arcana}</Text>
          <Text style={S.tiny}>{card.theme}</Text>
        </View>;
      })}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  frontImage: { aspectRatio: 0.68, width: '100%', borderRadius: 18, borderWidth: 2, borderColor: '#d4b77b' },
  reading: { gap: 12, paddingTop: 14 },
  action: { gap: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.line },
  spread: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, paddingTop: 5 },
  back: { width: '18%', aspectRatio: 0.68, borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: '#9da8c4', backgroundColor: '#25324b' },
  backArt: { ...StyleSheet.absoluteFillObject, borderRadius: 9 },
  pressed: { opacity: 0.58, transform: [{ scale: 0.97 }] },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line },
});
