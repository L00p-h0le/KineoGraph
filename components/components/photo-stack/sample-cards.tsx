import type { ReactNode } from "react";
import type { PhotoCard } from "./PhotoStack";

/** The look the lines share: white shapes with a grey line. FAINT is an unfilled detail, BRIGHT the one line that stands out. */
const FAINT = "fill-none stroke-[#cfcfd6]", BRIGHT = "stroke-[#232327] stroke-[1.6]";
const drawing = (label: string, lines: ReactNode): PhotoCard => ({
  label,
  content: (
    <svg viewBox="0 0 288 288" role="img" aria-label={label} className="fill-white stroke-[#8b8b95] stroke-[1.3] [stroke-linecap:round] [stroke-linejoin:round]">{lines}</svg>
  ),
});

/** Stand-in drawings. For a photo: { label: "Cottage", content: <img src="/house.jpg" alt="White cottage" /> }. */
export const sampleCards: PhotoCard[] = [
  drawing("Cottage", <>
    <path d="M36 98 50 34H258L272 98Z" />
    <path className={FAINT} d="M58 50H250M54 66H254M50 82H258" />
    <path d="M44 98H264V220H44Z" />
    <path d="M130 104 176 26 222 104" />
    <path className={FAINT} d="M139 104 176 41 213 104" />
    <path d="M165 98V76a11 11 0 0 1 22 0V98Z" />
    <path className={FAINT} d="M176 65V98M165 82H187" />
    <path d="M72 140H102V188H72ZM232 140H254V188H232Z" />
    <path className={FAINT} d="M87 140V188M72 164H102M243 140V188M232 164H254" />
    <path className={BRIGHT} d="M158 220V154H194V220" />
    <path d="M164 161H173V188H164ZM179 161H188V188H179Z" />
    <path d="M134 150V220M138 150V220M214 150V220M218 150V220" />
    <path d="M122 150 156 122H196L230 150Z" />
    <path className={FAINT} d="M143 133H209M132 142H220" />
    <path d="M14 226V196l3-4 3 4V226M23 226V196l3-4 3 4V226M32 226V196l3-4 3 4V226M41 226V196l3-4 3 4V226M50 226V196l3-4 3 4V226M59 226V196l3-4 3 4V226M68 226V196l3-4 3 4V226M77 226V196l3-4 3 4V226M86 226V196l3-4 3 4V226M95 226V196l3-4 3 4V226M104 226V196l3-4 3 4V226M113 226V196l3-4 3 4V226M122 226V196l3-4 3 4V226M131 226V196l3-4 3 4V226M14 203H137M14 217H137M212 226V196l3-4 3 4V226M221 226V196l3-4 3 4V226M230 226V196l3-4 3 4V226M239 226V196l3-4 3 4V226M248 226V196l3-4 3 4V226M257 226V196l3-4 3 4V226M266 226V196l3-4 3 4V226M275 226V196l3-4 3 4V226M212 203H281M212 217H281" />
    <path className={FAINT} d="M156 226 140 288M196 226 212 288M24 250h10M64 266h12M238 246h12M256 270h10M96 246h8" />
  </>),
  drawing("Lighthouse", <>
    <circle className={FAINT} cx="222" cy="74" r="24" />
    <path className={FAINT} d="M8 196q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0" />
    <path d="M126 210 134 92H168L176 210Z" />
    <path className={FAINT} d="M132 124 170 134M130 150 172 160M128 176 174 186" />
    <path d="M126 92H176V84H126ZM136 84V58H166V84M130 58 151 38 172 58Z" />
    <path className={BRIGHT} d="M144 84V64H158V84" />
    <path d="M151 38V26" />
    <path d="M186 210V180L204 166 222 180V210Z" />
    <path className={FAINT} d="M199 210V192H210V210" />
    <path d="M60 236 84 214 112 208H232L250 222 262 240Z" />
    <path className={FAINT} d="M92 226 118 220M150 228 178 218M206 230 226 224" />
    <path className={FAINT} d="M8 250q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0M24 268q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0" />
  </>),
  drawing("Sailing boat", <>
    <path className={FAINT} d="M0 170 44 138 78 160 122 124 170 164 216 142 288 172" />
    <path className={FAINT} d="M8 176q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0" />
    <path className={BRIGHT} d="M150 34V196" />
    <path d="M158 48Q226 118 224 182H158ZM142 66Q92 128 82 182H142Z" />
    <path className={FAINT} d="M158 92H198M158 136H218M142 112H113M142 148H95" />
    <path d="M66 196H238Q226 230 200 232H104Q78 228 66 196Z" />
    <path className={FAINT} d="M74 208H231" />
    <path d="M150 34 168 41 150 48" />
    <path className={FAINT} d="M8 240q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0M40 258q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0q4-4 8 0t8 0" />
  </>),
  drawing("Mountain lake", <>
    <path className={BRIGHT} d="M226 40a18 18 0 1 0 14 30a15 15 0 0 1-14-30Z" />
    <path d="M0 176 62 96 96 138 158 48 224 140 246 116 288 176Z" />
    <path className={FAINT} d="M136 80 148 90 158 80 170 92 180 79M48 114 60 122 72 109M158 92 146 128M170 100 192 140" />
    <path d="M0 176H288" />
    <path d="M36 200 52 164 68 200ZM40 182 52 150 64 182ZM52 200V212M66 210 80 178 94 210ZM80 210V220M232 206 248 166 264 206ZM237 186 248 154 259 186ZM248 206V218" />
    <path className={FAINT} d="M112 192H190M128 204H214M106 216H176M136 230H226M92 244H168M150 258H206" />
  </>),
];
