import {
  Noto_Nastaliq_Urdu, Noto_Sans_Bengali, Noto_Sans_Gujarati, Noto_Sans_Gurmukhi, Noto_Sans_Kannada, Noto_Sans_Malayalam,
  Noto_Sans_Meetei_Mayek, Noto_Sans_Ol_Chiki, Noto_Sans_Oriya, Noto_Sans_Tamil, Noto_Sans_Telugu,
} from "next/font/google";

// preload: false, so a font is only downloaded when its script appears on screen.
const bn = Noto_Sans_Bengali({ variable: "--f-bn", subsets: ["bengali"], preload: false });
const gu = Noto_Sans_Gujarati({ variable: "--f-gu", subsets: ["gujarati"], preload: false });
const pa = Noto_Sans_Gurmukhi({ variable: "--f-pa", subsets: ["gurmukhi"], preload: false });
const kn = Noto_Sans_Kannada({ variable: "--f-kn", subsets: ["kannada"], preload: false });
const ml = Noto_Sans_Malayalam({ variable: "--f-ml", subsets: ["malayalam"], preload: false });
const or = Noto_Sans_Oriya({ variable: "--f-or", subsets: ["oriya"], preload: false });
const ta = Noto_Sans_Tamil({ variable: "--f-ta", subsets: ["tamil"], preload: false });
const te = Noto_Sans_Telugu({ variable: "--f-te", subsets: ["telugu"], preload: false });
const ur = Noto_Nastaliq_Urdu({ variable: "--f-ur", subsets: ["arabic"], preload: false });
const sat = Noto_Sans_Ol_Chiki({ variable: "--f-sat", subsets: ["ol-chiki"], preload: false });
const mni = Noto_Sans_Meetei_Mayek({ variable: "--f-mni", subsets: ["meetei-mayek"], preload: false });

export const scriptFontVars = [bn, gu, pa, kn, ml, or, ta, te, ur, sat, mni].map((f) => f.variable).join(" ");
