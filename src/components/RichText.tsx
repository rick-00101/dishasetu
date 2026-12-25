import { Fragment } from "react";

/** Figures get tabular mono; exam codes and portals are kept from page translators. */
const SPLIT = /(₹\s?\d[\d,]*(?:\.\d+)?(?<!,)|\d+(?:\.\d+)?%|\b[A-Z][A-Z-]{2,}\b|\b(?:[a-z0-9-]+\.)+(?:gov\.in|nic\.in|ac\.in|edu\.in|in|edu)\b)/g;
const FIGURE = /^(?:₹|\d)/;

export function RichText({ text }: { text: string }) {
  return text.split(SPLIT).map((part, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
    return FIGURE.test(part)
      ? <span key={i} className="num">{part}</span>
      : <span key={i} translate="no">{part}</span>;
  });
}
