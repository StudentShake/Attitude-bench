/** Work in progress: goes beside anything that isn't finished, whether or not you can try it already. */
export default function Wip({ parked }) {
  return <span className="wip">WIP{parked && ", parked"}<span className="sr-only">, not finished yet</span></span>;
}
