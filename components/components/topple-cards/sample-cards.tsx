import type { ToppleCard } from "./ToppleCards";

/** Stand-in pictures, served from public/topple-photos. Put your own in their place. */
export const sampleCards: ToppleCard[] = [
  {
    title: "Blue hour", src: "/topple-photos/blue-hour.jpg", alt: "Dark blue clouds over an orange horizon",
    icon: <path d="M10 5l1.9 5.1L17 12l-5.1 1.9L10 19l-1.9-5.1L3 12l5.1-1.9zM18.5 3v5M16 5.5h5M19 17v3M17.5 18.5h3" />,
  },
  {
    title: "Moonrise", src: "/topple-photos/moonrise.jpg", alt: "A full moon over a green field",
    icon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.500 10.500z" />,
  },
  {
    title: "Dusk", src: "/topple-photos/dusk.jpg", alt: "A pier house on still water under a pink sky",
    icon: <path d="M3 8h18M3 13h18M7 4v16M17 4v16M12 8v5" />,
  },
  {
    title: "Pink drift", src: "/topple-photos/pink-drift.jpg", alt: "Pink clouds drifting across a blue sky",
    icon: <path d="M7 18.500a4 4 0 0 1-.6-7.950 5.500 5.500 0 0 1 10.600-1.300A4.700 4.700 0 0 1 16.500 18.500z" />,
  },
];
