// The centre column of a list or an editor.

import type { ComponentPropsWithoutRef } from "react";
import { useBottomFade } from "./use-bottom-fade";

/** The centre column; fades at its bottom while content hides below. */
export const Column = (props: Omit<ComponentPropsWithoutRef<"main">, "className">) => {
  const fade = useBottomFade<HTMLElement>();
  return <main {...props} className={fade.isFading ? "page fading" : "page"} ref={fade.box} onScroll={fade.onScroll} />;
};
