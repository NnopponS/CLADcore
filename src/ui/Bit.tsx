export type Mood = 'idle' | 'happy' | 'sad' | 'think';

/** Bit, a function node with a face. Holds a Run arrow when things work and a broken one when they do not. */
export function Bit({ mood = 'idle', size = 84 }: { mood?: Mood; size?: number }) {
  return (
    <svg className={`bit ${mood}`} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <g className="bit-body">
        <path d="M4 44H18M4 62H18" stroke="var(--fundamentals)" strokeWidth="5" />
        <path d="M82 53H96" stroke="var(--environment)" strokeWidth="5" />
        <path d="M36 82V92M64 82V92" stroke="#3b3a36" strokeWidth="5" strokeLinecap="round" />
        <rect x="18" y="26" width="64" height="57" rx="7" fill="#fff1a8" stroke="#3b3a36" strokeWidth="4" />
        <g className="bit-eyes">
          <ellipse cx="39" cy="50" rx="5" ry={mood === 'happy' ? 3 : 7} fill="#3b3a36" />
          <ellipse cx="61" cy="50" rx="5" ry={mood === 'happy' ? 3 : 7} fill="#3b3a36" />
        </g>
        <path
          d={mood === 'happy' ? 'M38 63Q50 77 62 63' : mood === 'sad' ? 'M40 71Q50 61 60 71' : mood === 'think' ? 'M43 68H57' : 'M42 65Q50 71 58 65'}
          fill="none" stroke="#3b3a36" strokeWidth="4" strokeLinecap="round"
        />
      </g>
      {mood === 'happy' && <path className="bit-arrow" d="M34 8H50V1L68 12L50 23V16H34Z" fill="#fff" stroke="#3b3a36" strokeWidth="3" strokeLinejoin="round" />}
      {mood === 'sad' && <path className="bit-arrow" d="M32 8H42L38 16H32ZM48 8H52V1L68 12L52 23V16H44Z" fill="#b9b6ae" stroke="#3b3a36" strokeWidth="3" strokeLinejoin="round" />}
    </svg>
  );
}

/** End of a practice round. */
export function Finish({ right, total }: { right: number; total: number }) {
  const share = total ? right / total : 0;
  return (
    <div className="finish">
      <Bit mood={share >= 0.7 ? 'happy' : share >= 0.4 ? 'think' : 'sad'} size={132} />
      <p className="big-num">{right}/{total}</p>
      <p>{share === 1 ? 'Every answer right.' : share >= 0.7 ? 'Above the 70% pass mark.' : 'Below the 70% pass mark. Missed questions wait for you in Review.'}</p>
      <p className="xp-pop">+{right * 10} XP</p>
    </div>
  );
}
