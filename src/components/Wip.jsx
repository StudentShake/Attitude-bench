/** Work in progress: goes beside anything that isn't on the site yet. */
export default function Wip({ parked }) {
  return <span className="wip">WIP{parked && ", parked"}<span className="sr-only">, not on the site yet</span></span>;
}
