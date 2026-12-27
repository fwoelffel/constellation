import { useLayoutEffect, useRef } from "react";
import { createNebula } from "./clouds";

/** The living background. Reads the stars on the page, so it comes after them. */
export function Nebula() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const nebula = useRef<ReturnType<typeof createNebula>>(null);
  useLayoutEffect(() => {
    const created = (nebula.current = createNebula(canvas.current!));
    canvas.current!.hidden = created === null;
    return () => created?.dispose();
  }, []);
  useLayoutEffect(() => nebula.current?.sync());
  return <canvas ref={canvas} className="nebula" aria-hidden="true" />;
}
