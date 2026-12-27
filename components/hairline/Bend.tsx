"use client";

import { HairlineFigure, type HairlineProps } from "./HairlineFigure";
import { bend } from "./bend-figure";

export const Bend = (props: HairlineProps) => <HairlineFigure {...props} figure={bend} />;
