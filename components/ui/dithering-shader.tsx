"use client";

import { useEffect, useRef, useState } from "react";

type DitheringShape = "wave" | "circle" | "square";
type DitheringType = "8x8" | "4x4" | "2x2";

interface DitheringShaderProps {
  shape?: DitheringShape;
  type?: DitheringType;
  colorBack?: string;
  colorFront?: string;
  pxSize?: number;
  speed?: number;
  className?: string;
}

const DITHER_MATRICES: Record<DitheringType, number[][]> = {
  "2x2": [
    [0, 2],
    [3, 1],
  ],
  "4x4": [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ],
  "8x8": [
    [0, 48, 12, 60, 3, 51, 15, 63],
    [32, 16, 44, 28, 35, 19, 47, 31],
    [8, 56, 4, 52, 11, 59, 7, 55],
    [40, 24, 36, 20, 43, 27, 39, 23],
    [2, 50, 14, 62, 1, 49, 13, 61],
    [34, 18, 46, 30, 33, 17, 45, 29],
    [10, 58, 6, 54, 9, 57, 5, 53],
    [42, 26, 38, 22, 41, 25, 37, 21],
  ],
};

export function DitheringShader({
  shape = "wave",
  type = "8x8",
  colorBack = "#001122",
  colorFront = "#ff0088",
  pxSize = 3,
  speed = 0.6,
  className,
}: DitheringShaderProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const { width, height } = dimensions;
    if (width === 0 || height === 0) return;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const matrix: number[][] = DITHER_MATRICES[type] ?? DITHER_MATRICES["8x8"];
    const matrixSize = type === "8x8" ? 8 : type === "4x4" ? 4 : 2;

    let frame = 0;
    let startTime: number | null = null;

    const draw = (now: number) => {
      if (startTime === null) startTime = now;
      const elapsed = (now - startTime) / 1000;

      // Clear each frame so dots don't accumulate on a transparent canvas
      ctx.clearRect(0, 0, width, height);

      const cols = Math.ceil(width / pxSize);
      const rows = Math.ceil(height / pxSize);

      ctx.fillStyle = colorFront;

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const mx = col % matrixSize;
          const my = row % matrixSize;
          const threshold = matrix[my]![mx]! / 63;

          let noise = 0;
          if (shape === "wave") {
            noise = Math.sin((col * pxSize) * 0.02 + elapsed * speed * 2) * 0.5 + 0.5;
          } else if (shape === "circle") {
            const cx = width / 2;
            const cy = height / 2;
            const dist = Math.sqrt(Math.pow(col * pxSize - cx, 2) + Math.pow(row * pxSize - cy, 2));
            noise = Math.sin(dist * 0.01 + elapsed * speed) * 0.5 + 0.5;
          } else {
            noise = Math.sin(row * pxSize * 0.02 + elapsed * speed) * 0.5 + 0.5;
          }

          if (noise > threshold) {
            ctx.fillRect(col * pxSize, row * pxSize, pxSize, pxSize);
          }
        }
      }

      frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);

    return () => {
      if (frame) cancelAnimationFrame(frame);
    };
  }, [shape, type, colorFront, pxSize, speed, dimensions.width, dimensions.height]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const update = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      setDimensions({
        width: parent.clientWidth,
        height: parent.clientHeight,
      });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{
        width: "100%",
        height: "100%",
        display: "block",
        backgroundColor: colorBack,
      }}
    />
  );
}
