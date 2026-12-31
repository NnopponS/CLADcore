import { useState } from 'react';
import { unlock } from '../vault';
import { Bit } from '../ui/Bit';

const MESSAGE = {
  wrong: 'That username or password is not right. Check it and try again.',
  offline: 'The lessons could not be downloaded. Check your connection and try again.',
};

export function Login({ onIn }: { onIn: () => void }) {
  const [state, setState] = useState<'idle' | 'busy' | 'wrong' | 'offline'>('idle');
  const [show, setShow] = useState(false);
  const busy = state === 'busy';
  const failed = state === 'wrong' || state === 'offline';
  return (
    <main className="login">
      <Bit mood={failed ? 'sad' : busy ? 'think' : 'idle'} size={112} />
      <h1>CLADcore</h1>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          setState('busy');
          const got = await unlock(String(f.get('username')), String(f.get('password')), f.get('remember') === 'on');
          if (got === 'ok') onIn();
          else setState(got);
        }}
      >
        <label>Username<input name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required /></label>
        <label>
          Password
          <input name="password" type={show ? 'text' : 'password'} autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} required aria-describedby="login-message" />
        </label>
        <label className="tick"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />Show password</label>
        <label className="tick"><input type="checkbox" name="remember" defaultChecked />Remember this device</label>
        <p id="login-message" role="status" className="bad">{failed ? MESSAGE[state] : ''}</p>
        <button type="submit" className="btn primary wide" disabled={busy}>{busy ? 'Opening' : 'Log in'}</button>
      </form>
    </main>
  );
}
