import type { ReactNode } from "react";

import "./ReadTitle.css";

/** The title on a Share link's page. */
export const ReadTitle = ({ children }: { readonly children: ReactNode }) => <h1 className="read-title lettering">{children}</h1>;
