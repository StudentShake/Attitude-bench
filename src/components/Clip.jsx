import { useEffect, useRef, useState } from "react";
import { useThemeControls } from "../lib/theme.js";
import { joinClips } from "../lib/oneClip.js";
import { Play, Pause } from "./Icons.jsx";
import "./clip.css";

const FILES = import.meta.glob("../assets/next/*.{mp4,webp}", { query: "?url", import: "default", eager: true });
const file = (name) => FILES[`../assets/next/${name}`];

/** Where each still was taken, in seconds. The clip starts there, so nothing jumps when it begins to play. */
const STILL_AT = { "timeline-playback": 6.5, "rate-limit-fix": 4.6, "turn-and-look": 3.1, "guess-then-watch": 5.4, "first-visit": 7.4, "two-paths": 4, "orbit-plan": 7, dock: 11.2, track: 3, phone: 4.4, worlds: 4.1, release: 1.9, transfer: 2.5, "mission-film": 18.4, sky: 8.9 };

/** A picture of a screen, in the colours of the current theme. */
export function Shot({ name, alt, className = "" }) {
  const { mode } = useThemeControls();
  return (
    <div className={`clip ${className}`}>
      <img src={file(`${name}-${mode}.webp`)} alt={alt} width="1280" height="720" loading="lazy" decoding="async" />
    </div>
  );
}

/** A short silent film of a screen. A still until it plays, and nothing downloads before that. */
export default function Clip({ name, title, alt }) {
  const { mode } = useThemeControls();
  const box = useRef(null), film = useRef(null), group = useRef(null);
  const [on, setOn] = useState(false);
  const [used, setUsed] = useState(false); // the film is only added once it's wanted
  const [seen, setSeen] = useState(false); // and shown once it has a picture

  useEffect(() => {
    group.current = joinClips(box.current, (yes) => { setOn(yes); if (yes) setUsed(true); });
    return () => group.current.leave();
  }, []);
  useEffect(() => {
    const v = film.current;
    if (!v) return;
    if (on) v.play().catch(() => setOn(false)); // a phone saving power may refuse: the still stays
    else v.pause();
  }, [on, used, mode]);

  return (
    <div className="clip" ref={box} onPointerEnter={(e) => e.pointerType === "mouse" && group.current.over(true)} onPointerLeave={() => group.current.over(false)}>
      <img src={file(`${name}-${mode}.webp`)} alt={alt} width="1280" height="720" loading="lazy" decoding="async" />
      {used && (
        <video key={mode} ref={film} className={seen ? "seen" : undefined} src={`${file(`${name}-${mode}.mp4`)}#t=${STILL_AT[name] || 0}`} muted loop playsInline preload="auto" aria-hidden="true" tabIndex={-1}
          onPlaying={() => setSeen(true)} onEmptied={() => setSeen(false)} />
      )}
      <button type="button" className="clip-btn" onClick={() => group.current.press(on)} aria-label={`${on ? "Pause" : "Play"} the clip: ${title}`}>
        {on ? <Pause size={17} /> : <Play size={17} />}
      </button>
    </div>
  );
}
