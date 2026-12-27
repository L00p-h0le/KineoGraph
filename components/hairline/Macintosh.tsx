"use client";

import { HairlineFigure, type HairlineProps } from "./HairlineFigure";
import { macintosh } from "./macintosh-figure";

export const Macintosh = (props: HairlineProps) => <HairlineFigure {...props} figure={macintosh} />;
