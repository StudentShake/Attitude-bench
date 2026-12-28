import { Link } from "react-router-dom";
import { Back } from "./Icons.jsx";

/** For pages that only What's next links to: where you are, what to expect, and the way back. */
export default function Early({ part }) {
  return (
    <p className="early">
      <Link className="link" to={`/whats-next#${part}`}><Back size={16} />What&apos;s next</Link>
      <span>Early version. A lot will change before it&apos;s released.</span>
    </p>
  );
}
