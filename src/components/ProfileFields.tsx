import { useState } from 'react';
import { AVATARS, NAME_MAX, type Profile, funkyName, randomAvatar } from '../lib/profile';

/** Pick an avatar, and type a name or roll a funky one to match. */
export function ProfileFields({ id, value, onChange }: { id: string; value: Profile; onChange: (p: Profile) => void }) {
  const [chosen, setChosen] = useState(false); // once you tap an avatar, rolling a name keeps it
  const roll = () => {
    const avatar = chosen && value.avatar ? value.avatar : randomAvatar();
    let name = funkyName(avatar);
    while (name === value.name) name = funkyName(avatar);
    onChange({ name, avatar });
  };
  return (
    <div className="space-y-3">
      <fieldset>
        <legend className="mb-1 font-semibold">Your avatar</legend>
        <div className="grid grid-cols-6 gap-1">
          {AVATARS.map((a) => (
            <button key={a} type="button" aria-label={`Avatar ${a}`} aria-pressed={a === value.avatar} onClick={() => (setChosen(true), onChange({ ...value, avatar: a }))}
              className={`grid min-h-11 place-items-center rounded-lg text-[26px] leading-none ${a === value.avatar ? 'bg-panel outline-3 -outline-offset-3 outline-brand' : ''}`}>{a}</button>
          ))}
        </div>
      </fieldset>
      <label className="block"><span className="mb-1 block font-semibold">Your festival name</span>
        <input id={id} className="field" value={value.name} maxLength={NAME_MAX} onChange={(e) => onChange({ ...value, name: e.target.value })} autoComplete="off" /></label>
      <p className="text-[15px] text-soft">Made up is best, so nobody can tell who you are if a crew link gets out. Just tell your crew which one is you.</p>
      <button type="button" className="btn w-full" onClick={roll}>Give me another name</button>
    </div>
  );
}
