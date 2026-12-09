// The one load-then-fail hook: loading, then ready or failed.

import { useCallback, useEffect, useState } from "react";

/** A load still running, or its ready or failed outcome. */
export type Loaded<Ready, Failed> = Readonly<{ status: "loading" }> | Ready | Failed;

/** Run load now and on reload(); fail names a failure. Both stable. */
export function useLoaded<Ready, Failed>(
  load: () => Promise<Ready>,
  fail: (error: unknown) => Failed,
): Readonly<{ loaded: Loaded<Ready, Failed>; reload: () => void }> {
  const [loaded, setLoaded] = useState<Loaded<Ready, Failed>>({ status: "loading" });
  const reload = useCallback(() => {
    load().then(
      (ready) => setLoaded(ready),
      (error: unknown) => setLoaded(fail(error)),
    );
  }, [load, fail]);
  useEffect(reload, [reload]);
  return { loaded, reload };
}
