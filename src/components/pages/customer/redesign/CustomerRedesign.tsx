"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { END_HTML, MID_HTML, TOP_HTML } from "./markup";
import { initCustomerRedesign } from "./customerRedesignScript";
import "./customer-redesign.css";

type Props = {
  /** Rendered after the products grid (the live Special Ready Deals). */
  afterProducts?: ReactNode;
  /** Rendered after the BLUETTI and video showcase chunk (the live Australia map). */
  afterShowcase?: ReactNode;
};

/**
 * Customer page redesign (Dec 2026): AI hero, Design your System, benefits, seven
 * cinemascope films, drone-cleaning maintenance, products, BLUETTI EP2000 and
 * products, video showcase and technology. The site Header, Footer and the live
 * deals, map, reviews and payment sections stay as they are.
 */
export function CustomerRedesign({ afterProducts, afterShowcase }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!rootRef.current) return;
    return initCustomerRedesign(rootRef.current);
  }, []);

  return (
    <div className="elc-root" ref={rootRef}>
      <div className="elc" dangerouslySetInnerHTML={{ __html: TOP_HTML }} />
      {afterProducts}
      <div className="elc" dangerouslySetInnerHTML={{ __html: MID_HTML }} />
      {afterShowcase}
      <div className="elc" dangerouslySetInnerHTML={{ __html: END_HTML }} />
    </div>
  );
}
