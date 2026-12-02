"use client";

import Image from "next/image";
import { useState } from "react";

import { cn } from "@/lib/utils";

const SAMPLE = 32;

/**
 * True for a mostly dark mark on a transparent background, which disappears
 * on the dark theme. A logo that fills its square brings its own background.
 */
function isDarkMark(image: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SAMPLE;
  const context = canvas.getContext("2d");
  if (!context) return false;
  // A data URI, so the canvas stays readable.
  context.drawImage(image, 0, 0, SAMPLE, SAMPLE);
  const { data } = context.getImageData(0, 0, SAMPLE, SAMPLE);

  let visible = 0;
  let dark = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] <= 64) continue;
    visible++;
    const luminance =
      0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    if (luminance < 70) dark++;
  }
  const filled = visible / SAMPLE ** 2;
  return filled < 0.95 && dark / Math.max(visible, 1) >= 0.5;
}

/** Favicon of a company. Dark marks get a light plate on the dark theme. */
export function LogoImage({ src, size }: { src: string; size: number }) {
  const [plate, setPlate] = useState(false);

  return (
    // Already inlined as a data URI: nothing for the image optimizer to fetch.
    <Image
      src={src}
      alt=""
      width={size}
      height={size}
      unoptimized
      onLoad={(event) => setPlate(isDarkMark(event.currentTarget))}
      className={cn(
        "rounded-sm",
        // Padding inside the same box, so nothing around it moves.
        plate && "dark:bg-white dark:p-[8%]",
      )}
    />
  );
}
