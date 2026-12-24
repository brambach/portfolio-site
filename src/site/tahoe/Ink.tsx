/** A line that inks in a word at a time as you read down to it (planes.css). */
export default function Ink({ children, className = '' }: { children: string; className?: string }) {
  const words = children.split(' ');
  return <p className={`${className} th-inked`}>
    {words.map((word, i) => <span key={i} style={{ ['--i' as string]: i }}>{word}{i < words.length - 1 ? ' ' : ''}</span>)}
  </p>;
}
