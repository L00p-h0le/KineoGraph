"use client";

import { HairlineFigure, type HairlineProps } from "./HairlineFigure";
import { folder } from "./folder-figure";

export const Folder = (props: HairlineProps) => <HairlineFigure tone="blue" {...props} figure={folder} />;
