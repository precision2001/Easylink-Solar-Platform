"use client";

import Image from "next/image";
import { PortalIcon, type PortalIconName } from "@/components/customer/portal/PortalIcon";
import type { SolarProduct } from "./types";
import Icon from "@/components/ui/Icons";

type Props = {
  product: SolarProduct;
  onAdd: () => void;
};

const KIND: Record<SolarProduct["category"], string> = {
  panel: "Solar panel",
  inverter: "Inverter",
  battery: "Battery",
  "ev-charger": "EV charger",
  "heat-pump": "Heat pump",
  "portable-power": "Portable power",
};

/** Drawn when the catalogue has no photo of the product. */
const ICON: Record<SolarProduct["category"], PortalIconName> = {
  panel: "sun",
  inverter: "bolt",
  battery: "battery",
  "ev-charger": "plug",
  "heat-pump": "leaf",
  "portable-power": "battery",
};

export function SolarProductCard({ product, onAdd }: Props) {
  return (
    <article className="hp-card hp-product">
      <figure>
        {product.imageUrl ? (
          <Image src={product.imageUrl} alt={product.name} width={240} height={160} unoptimized />
        ) : (
          <PortalIcon name={ICON[product.category]} size={84} />
        )}
        {product.bestSeller ? (
          <span className="hp-pill" data-tone="good">
            Best seller
          </span>
        ) : null}
      </figure>
      <div>
        <p>{[product.brand, KIND[product.category]].filter(Boolean).join(", ")}</p>
        <h3>{product.name}</h3>
        {product.rating ? (
          <p>
            {product.rating} out of 5 ({product.reviewCount} {product.reviewCount === 1 ? "review" : "reviews"})
          </p>
        ) : null}
        <footer>
          <strong data-ask={product.priceValue ? undefined : ""}>{product.price}</strong>
          <button type="button" onClick={onAdd} aria-label={`Add ${product.name} to cart`}>
            <Icon name="ProductCart" className="size-5 shrink-0" aria-hidden />
            Add
          </button>
        </footer>
      </div>
    </article>
  );
}
