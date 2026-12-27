"use client";

import { HairlineFigure, type HairlineProps } from "./HairlineFigure";
import { topple } from "./topple-figure";

export const Topple = (props: HairlineProps) => <HairlineFigure tone="blue" {...props} figure={topple} />;
