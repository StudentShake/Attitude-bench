/* The roadmap panel isn't in the menu. After you've opened it once on a device, the footer there links to it. */
const KEY = "attitude-bench:panel-here";

export const panelUsedHere = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
export const rememberPanelHere = () => { try { localStorage.setItem(KEY, "1"); } catch { /* fine without it */ } };
