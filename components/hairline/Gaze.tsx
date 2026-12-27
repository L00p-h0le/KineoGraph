"use client";

import { HairlineFigure, type HairlineProps } from "./HairlineFigure";
import { gaze } from "./gaze-figure";
import "./gaze.css";

export const Gaze = (props: HairlineProps) => <HairlineFigure {...props} figure={gaze} />;
