/* Small stroke icons. 20px box, currentColor. */

const S = ({ children, size = 20, ...rest }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
    {children}
  </svg>
);

export const Sun = (p) => (
  <S {...p}><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" /></S>
);
export const Moon = (p) => (
  <S {...p}><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></S>
);
export const Reset = (p) => (
  <S {...p}><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" /><path d="M3.5 4v4.5H8" /></S>
);
export const Dice = (p) => (
  <S {...p}><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><circle cx="8.5" cy="8.5" r="1" fill="currentColor" /><circle cx="15.5" cy="15.5" r="1" fill="currentColor" /><circle cx="15.5" cy="8.5" r="1" fill="currentColor" /><circle cx="8.5" cy="15.5" r="1" fill="currentColor" /><circle cx="12" cy="12" r="1" fill="currentColor" /></S>
);
export const Play = (p) => (
  <S {...p}><path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="none" /></S>
);
export const Pause = (p) => (
  <S {...p}><path d="M8 5v14M16 5v14" strokeWidth="3" /></S>
);
export const Eye = (p) => (
  <S {...p}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></S>
);
export const EyeOff = (p) => (
  <S {...p}><path d="M3 3l18 18" /><path d="M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.7M6.6 6.7C4 8.4 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></S>
);
export const Arrow = (p) => (
  <S {...p}><path d="M5 12h14M13 6l6 6-6 6" /></S>
);
export const Back = (p) => (
  <S {...p}><path d="M19 12H5M11 6l-6 6 6 6" /></S>
);
export const Check = (p) => (
  <S {...p}><path d="M4.5 12.5l5 5 10-11" /></S>
);
export const Cross = (p) => (
  <S {...p}><path d="M6 6l12 12M18 6L6 18" /></S>
);
export const Flip = (p) => (
  <S {...p}><path d="M7 4L3.5 7.5 7 11" /><path d="M3.5 7.5H15a5 5 0 0 1 0 10h-2" /></S>
);

/** The site mark: a body triad leaning out of a dashed reference triad. */
export function Mark({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="var(--card)" stroke="var(--line)" strokeWidth="1.5" />
      <g strokeLinecap="round" strokeWidth="1.6" strokeDasharray="1.5 2.4" stroke="var(--faint)">
        <path d="M14 19L14 6" /><path d="M14 19L26 19" /><path d="M14 19L7 25" />
      </g>
      <g strokeLinecap="round" strokeWidth="2.6">
        <path d="M14 19L22 8" stroke="var(--ax2)" />
        <path d="M14 19L26 24" stroke="var(--ax0)" />
        <path d="M14 19L6 14" stroke="var(--ax1)" />
      </g>
      <circle cx="14" cy="19" r="2.4" fill="var(--brand)" />
    </svg>
  );
}
export const Book = (p) => (
  <S {...p}><path d="M12 6.5C10 5 7 4.5 3.5 4.8v13.4c3.5-.3 6.5.2 8.5 1.8 2-1.6 5-2.1 8.5-1.8V4.8C17 4.5 14 5 12 6.5z" /><path d="M12 6.5V20" /></S>
);
export const Cube = (p) => (
  <S {...p}><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M4 7.5l8 4.5 8-4.5M12 12v9" /></S>
);
export const Film = (p) => (
  <S {...p}><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M3 14h18M9 14v5M15 14v5" /></S>
);
export const Pencil = (p) => (
  <S {...p}><path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z" /><path d="M14.5 6.5l3 3" /></S>
);
/** Three stars of a pattern, joined up. */
export const Stars = (p) => (
  <S {...p}><path d="M6.2 16.4L10.6 8.8M12.8 8.6l5 3.6" /><circle cx="5" cy="18.5" r="1.9" fill="currentColor" /><circle cx="11.7" cy="7" r="1.9" fill="currentColor" /><circle cx="19.4" cy="13.4" r="1.9" fill="currentColor" /></S>
);
export const Undo = (p) => (
  <S {...p}><path d="M8 5L3.5 9.5 8 14" /><path d="M3.5 9.5H14a6 6 0 0 1 0 12h-3" /></S>
);
export const Redo = (p) => (
  <S {...p}><path d="M16 5l4.5 4.5L16 14" /><path d="M20.5 9.5H10a6 6 0 0 0 0 12h3" /></S>
);
export const Info = (p) => (
  <S {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.6v.1" strokeWidth="2.4" /></S>
);
export const Plus = (p) => (
  <S {...p}><path d="M12 5v14M5 12h14" /></S>
);
export const Trash = (p) => (
  <S {...p}><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" /></S>
);
export const Layers = (p) => (
  <S {...p}><path d="M12 3.5l8.5 4.7L12 13 3.5 8.2z" /><path d="M3.5 12.6L12 17.3l8.5-4.7M3.5 16.6L12 21.3l8.5-4.7" /></S>
);
export const Repeat = (p) => (
  <S {...p}><path d="M17 2.5L20.5 6 17 9.5" /><path d="M3.5 11.5V10a4 4 0 0 1 4-4h13M7 21.5L3.5 18 7 14.5" /><path d="M20.5 12.5V14a4 4 0 0 1-4 4h-13" /></S>
);
export const LinkIcon = (p) => (
  <S {...p}><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3A4.5 4.5 0 0 0 13 4.6l-1 1" /><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3A4.5 4.5 0 0 0 11 19.4l1-1" /></S>
);
export const Keys = (p) => (
  <S {...p}><rect x="2.5" y="6" width="19" height="12" rx="2.5" /><path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M8 14h8" /></S>
);
export const Align = (p) => (
  <S {...p}><path d="M12 20V4M12 4l-3.5 3.5M12 4l3.5 3.5M4 20h16M20 20l-3-2.5" /></S>
);
export const First = (p) => (
  <S {...p}><path d="M6 5v14" strokeWidth="2.6" /><path d="M19 5.5v13L9 12z" fill="currentColor" stroke="none" /></S>
);
