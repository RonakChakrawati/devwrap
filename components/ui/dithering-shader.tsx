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

/**
 * Smooth animated wave without the dithering grid. Horizontal bands undulate
 * up and down across the canvas, creating a flowing look instead of speckled
 * dots that look like divided white parts.
 */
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

    let frame = 0;
    let startTime: number | null = null;

    const draw = (now: number) => {
      if (startTime === null) startTime = now;
      const elapsed = (now - startTime) / 1000;

      // Clear each frame
      ctx.clearRect(0, 0, width, height);

      // Base fill (background color)
      ctx.fillStyle = colorBack;
      ctx.fillRect(0, 0, width, height);

      // Draw smooth undulating bands
      const bandCount = 6;
      const bandHeight = height / bandCount;

      ctx.fillStyle = colorFront;

      for (let i = 0; i < bandCount; i++) {
        const centerY = i * bandHeight + bandHeight / 2;
        const offset = Math.sin(elapsed * speed + i * 1.5) * 20;
        const top = centerY + offset - bandHeight / 3;
        const bottom = centerY + offset + bandHeight / 3;

        ctx.beginPath();
        ctx.moveTo(0, top);
        // Smooth curve across the width using control points
        for (let x = 0; x <= width; x += 40) {
          const wave = Math.sin(x * 0.01 + elapsed * speed + i) * 8;
          ctx.lineTo(x, top + wave);
        }
        ctx.lineTo(width, bottom);
        for (let x = width; x >= 0; x -= 40) {
          const wave = Math.sin(x * 0.01 + elapsed * speed + i) * 8;
          ctx.lineTo(x, bottom + wave);
        }
        ctx.closePath();
        ctx.fill();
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
