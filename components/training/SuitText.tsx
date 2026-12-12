/** Color only suit symbols without changing the existing formatted labels. */
export function SuitText({ children }: { children: string }) {
  return <>{children.split(/([♣♥♠♦])/).map((part, index) => /[♣♥♠♦]/.test(part)
    ? <span key={index} className="training-suit-symbol" data-color={/[♥♦]/.test(part) ? "red" : "black"}>{part}</span>
    : part)}</>;
}
