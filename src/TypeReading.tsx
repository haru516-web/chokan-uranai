import { useState } from 'react';
import { Text, View } from 'react-native';
import { type Profile } from './domain';
import { BornSea, NameReadingDetails, TypeFortunes, TypeTraits } from './NameReading';
import { SelectedQuestionReading } from './Questions';
import { Button, Card, Heading, S, Section } from './ui';
import { fixedTypeCopy } from './dailyTypeCopy';
import { ownResident, type Question } from './voyage';

export function TypeReading({ profile, create, openQuestions, forget, shareTideCard, selectedQuestion }: {
  profile: Profile | null;
  create: () => void;
  openQuestions: () => void;
  forget: () => void;
  shareTideCard: () => void;
  selectedQuestion?: { question: Question };
}) {
  const [confirmForget, setConfirmForget] = useState(false);
  if (!profile) return <View style={S.stack}>
    <Heading tag="占い · タイプ診断" title="あなたは、どんなタイプ？"
      body="生年月日と名前から、季節・深さ・印を組み合わせた160通りのタイプを読み解きます。" />
    <Card>
      <Text style={S.h3}>まずは、あなたのタイプを見つけましょう</Text>
      <Text style={S.body}>結果は「占い」にいつでも残ります。今日の鑑定とは別に、自分の持ち味や人との関わり方を読み返せます。</Text>
      <Button onPress={create}>自分のタイプを占う　›</Button>
      <Button quiet onPress={openQuestions}>今の気持ちに近い問いを読む</Button>
    </Card>
  </View>;

  const entry = ownResident(profile);
  return <View style={S.stack}>
    <BornSea profile={profile} />
    <Text style={S.tiny}>タップできる言葉から、季節や名札の意味も確認できます。</Text>
    <TypeFortunes entry={entry} type={profile.t} />
    <TypeTraits entry={entry} type={profile.t} />
    {selectedQuestion && <SelectedQuestionReading question={selectedQuestion.question} profile={profile}
      dailyNote={fixedTypeCopy(profile.t, 'question', 2)} />}
    <Section title="タイプの読み方" />
    <NameReadingDetails profile={profile} />
    <Section title="次はどうする？" />
    <Button quiet onPress={openQuestions}>今の気持ちに近い問いを読む</Button>
    <Button quiet onPress={shareTideCard}>私のタイプを画像で共有</Button>
    <Section title="タイプを管理する" />
    <Button quiet onPress={create}>入力内容を変更</Button>
    {confirmForget ? <Card>
      <Text style={S.body}>この端末の潮札と入力内容を削除しますか？</Text>
      <Button quiet onPress={() => setConfirmForget(false)}>キャンセル</Button>
      <Button onPress={() => { setConfirmForget(false); forget(); }}>潮札を削除</Button>
    </Card> : <Button quiet onPress={() => setConfirmForget(true)}>この端末の潮札を削除する</Button>}
  </View>;
}
