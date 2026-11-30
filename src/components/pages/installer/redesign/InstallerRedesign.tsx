"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { END_HTML, MID_HTML, TOP_HTML } from "./markup";
import { initInstallerRedesign } from "./installerRedesignScript";
import "./installer-redesign.css";

type Props = {
  /** Rendered between the feature band and the coverage map (e.g. the live lead marketplace). */
  afterFeatures?: ReactNode;
  /** Rendered between the reviews and the closing call to action (e.g. membership levels). */
  afterReviews?: ReactNode;
};

/**
 * Installer landing redesign: AI hero, six scope films, pipeline, feature band,
 * animated coverage map, reviews and closing call to action. The site Header and
 * Footer stay as they are; this sits between them.
 */
export function InstallerRedesign({ afterFeatures, afterReviews }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!rootRef.current) return;
    return initInstallerRedesign(rootRef.current);
  }, []);

  return (
    <div className="elx-root" ref={rootRef}>
      <div className="elx" dangerouslySetInnerHTML={{ __html: TOP_HTML }} />
      {afterFeatures}
      <div className="elx" dangerouslySetInnerHTML={{ __html: MID_HTML }} />
      {afterReviews}
      <div className="elx" dangerouslySetInnerHTML={{ __html: END_HTML }} />
    </div>
  );
}
