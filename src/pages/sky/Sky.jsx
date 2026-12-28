import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Page } from "../../components/SiteChrome.jsx";
import Seg from "../../components/Seg.jsx";
import Early from "../../components/Early.jsx";
import Wip from "../../components/Wip.jsx";
import { usePref, useTitle } from "../../lib/hooks.js";
import { readOrbits } from "../../lib/satellites.js";
import { SAMPLE, SAMPLE_FROM } from "../../data/orbits.js";
import Tracker from "./Tracker.jsx";
import Finder from "./Finder.jsx";
import Frames from "./Frames.jsx";
import { useWorker } from "./useWorker.js";
import { KSC } from "./places.js";
import "./sky.css";

const TABS = [["tracker", "Star tracker"], ["find", "Find a satellite"], ["frames", "Frames"]];
const HEAD = {
  tracker: ["Point your phone at the stars", "A photo of the night sky is enough to tell which way your phone was pointing. Spacecraft find their attitude the same way."],
  find: ["Where is it right now?", "Pick a satellite and this tells you which way to face and how far to look up."],
  frames: ["From an orbit to a photo", "Orbit files and star maps don't use the same axes. Here's every turn between them, and what happens if you skip one."],
};

export default function Sky() {
  const [params, setParams] = useSearchParams(), tab = HEAD[params.get("do")] ? params.get("do") : "tracker";
  useTitle(HEAD[tab][0]);
  const go = useCallback((t) => setParams(t === "tracker" ? {} : { do: t }), [setParams]);
  const worker = useWorker();
  const sample = useMemo(() => ({ ...readOrbits(SAMPLE), from: SAMPLE_FROM, label: "Sample", sample: true }), []);
  const [orbits, setOrbits] = useState(sample);
  const [place, setPlace] = usePref("place", KSC);
  const [picked, setPicked] = useState(25544);
  const [when, setWhen] = useState(null); // null is now
  const [camera, setCamera] = useState(null);
  const example = useMemo(() => ({ sat: sample.sats.find((s) => s.id === 10967), ms: Date.UTC(2026, 11, 27, 23, 30, 20, 500) }), [sample]);
  const openFinder = useCallback(() => go("find"), [go]);
  return (
    <Page>
      <div className="wrap sky-wrap">
        <div className="sky-top">
          <div>
            <Early part="fun" />
            <h1>{HEAD[tab][0]} <Wip /></h1>
            <p className="lede">{HEAD[tab][1]}</p>
          </div>
          <Seg className="sky-tabs" label="Part of this page" value={tab} onChange={go} options={TABS} />
        </div>
        {/* the photo and its answer stay put while you look at the other parts */}
        <div hidden={tab !== "tracker"}><Tracker worker={worker} orbits={orbits} place={place} onNumbers={setCamera} openFinder={openFinder} /></div>
        {tab === "find" && <Finder active orbits={orbits} setOrbits={setOrbits} place={place} setPlace={setPlace} picked={picked} setPicked={setPicked} when={when} setWhen={setWhen} />}
        {tab === "frames" && <Frames orbits={orbits} place={place} picked={picked} when={when} camera={camera} example={example} />}
        <p className="sky-credits">Star map: <a href="https://github.com/ofrohn/d3-celestial">d3-celestial</a>, from Hipparcos. Orbits: <a href="https://celestrak.org">CelesTrak</a>. SGP4: <a href="https://github.com/shashwatak/satellite-js">satellite.js</a>. <a href="/assets/third-party.txt">Licenses</a>.</p>
      </div>
    </Page>
  );
}
