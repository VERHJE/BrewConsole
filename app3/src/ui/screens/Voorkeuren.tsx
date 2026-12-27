import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { CUE_SOUND_KEY, CUE_VIBRATE_KEY, VOICE_KEY, readCuePrefs, readVoice, saveCuePref } from '../../core/cues.ts';
import { href } from '../../core/router.ts';
import { playCue, say, unlockAudio } from '../cues.ts';
import { Panel, Switch } from '../settings-kit.tsx';

/** Wat de timer laat horen en voelen. Geldt voor dit toestel, daarom niet in het logboek. */
export function Voorkeuren(): JSX.Element {
  const [voice, setVoice] = useState(() => readVoice(localStorage));
  const [cues, setCues] = useState(() => readCuePrefs(localStorage));
  const canVibrate = 'vibrate' in navigator;
  const change = (key: Parameters<typeof saveCuePref>[1], on: boolean): void => { saveCuePref(localStorage, key, on); setCues(readCuePrefs(localStorage)); };
  return (
    <section class="settings">
      <div class="head"><a class="btn" href={href('meer')}>Terug</a><h1>Timer</h1></div>
      <Panel title="Signalen" sub="Deze keuzes gelden voor dit toestel.">
        <Switch name="cueSound" checked={cues.sound} onChange={on => change(CUE_SOUND_KEY, on)} title="Geluid" sub="Bij elke giet en aan het einde" />
        <Switch name="voice" checked={voice} onChange={on => { change(VOICE_KEY, on); setVoice(on); if (on) say('Zo klinkt de stem.'); }} title="Stem" sub="Leest elke stap voor" />
        {canVibrate && <Switch name="cueVibrate" checked={cues.vibrate} onChange={on => change(CUE_VIBRATE_KEY, on)} title="Trillen" sub="Bij een giet" />}
        <p><button class="btn" type="button" name="cueTest" onClick={() => { unlockAudio(); playCue('pour', cues); }}>Test het signaal</button></p>
        <p class="meta">Een tikje in de laatste drie seconden voor een giet, een dubbele piep als de giet begint, een aandachtssignaal als je “Doorgelopen” moet tikken en een stijgende toon als het klaar is. {canVibrate ? 'Het scherm blijft' : 'Trillen werkt niet op een iPhone; het scherm blijft wel'} aan tijdens het zetten.</p>
      </Panel>
    </section>
  );
}
