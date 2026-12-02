import { reduced, testing } from './feel';

/* A number on an odometer. Each digit is a wheel of 0 to 9 seen through a slot. When the number comes into view every
   wheel turns once round and on to its digit, left to right, and snaps there on the site's snappy spring, so the whole
   number lands in about 400ms. The figures are tabular, so the number keeps its width while it turns, and the slot
   fades at its top and bottom edge, so the wheel reads as a drum. Commas, plus signs and units are printed, not on
   wheels. The real number is in the page for screen readers (the caller puts it there); this part is only the picture
   of it. Under reduced motion the wheels sit on their digits from the start. */

/** Two turns of the wheel, one digit a line: it starts on the first 0 and stops on its digit in the second turn. */
const WHEEL = '0\n1\n2\n3\n4\n5\n6\n7\n8\n9\n0\n1\n2\n3\n4\n5\n6\n7\n8\n9';

export default function Odo({ value, go, delay = 0 }: { value: string; go: boolean; delay?: number }) {
  const still = reduced() || testing();
  let j = 0;
  return <span className={still ? 'odo still' : 'odo'} aria-hidden="true">
    {[...value].map((ch, i) => {
      if (!/\d/.test(ch)) return <span key={i} className="od-sep">{ch}</span>;
      const at = go || still ? 10 + Number(ch) : 0;
      return <span key={i} className="od" style={{ ['--p' as string]: at, ['--w' as string]: `${delay + j++ * 40}ms` }}>
        <span className="od-w">{ch}</span>
        <span className="od-reel">{WHEEL}</span>
      </span>;
    })}
  </span>;
}
