"use client";

import { PortalPageHeader } from "@/components/customer/portal/CustomerPortalShell";
import { useEffect, useMemo, useState } from "react";
import type { FilterValue } from "@/components/customer/products/CategoryFilterChips";
import { CategoryFilterChips } from "@/components/customer/products/CategoryFilterChips";
import { SelectedDesignProductsSection } from "@/components/customer/products/SelectedDesignProductsSection";
import { SolarProductCard } from "@/components/customer/products/SolarProductCard";
import type { SolarProduct } from "@/components/customer/products/types";
import { fetchPublicProducts } from "@/lib/public/products";
import { fetchCustomerDesigns } from "@/lib/customers/designs";
import { pickPrimaryDesign } from "@/lib/customers/customer-design-view";
import { designProductSummaryItems } from "@/lib/customers/design-products";
import type { DesignSummaryItem } from "@/components/customer/products/types";
import { useAppSelector } from "@/lib/store/hooks";
import { addLineToCart } from "@/components/cart/AddToCartButton";
import { MyOrders } from "@/components/cart/MyOrders";
import { CUSTOMER_PORTAL } from "@/utils/constant";

export default function SolarProductsPage() {
  const user = useAppSelector((s) => s.customerAuth.user);
  const [products, setProducts] = useState<SolarProduct[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterValue>("all");
  const [selectedDesignProducts, setSelectedDesignProducts] = useState<
    DesignSummaryItem[]
  >([]);

  useEffect(() => {
    let cancelled = false;
    fetchPublicProducts()
      .then((items) => {
        if (!cancelled) setProducts(items);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load products");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // The customer's own design equipment. Any failure just leaves the section
  // hidden; the catalogue above is still usable.
  useEffect(() => {
    let cancelled = false;
    fetchCustomerDesigns({ limit: 20 })
      .then((designs) => {
        if (!cancelled) {
          setSelectedDesignProducts(
            designProductSummaryItems(pickPrimaryDesign(designs)),
          );
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredProducts = useMemo(() => {
    if (filter === "all") return products;
    return products.filter((p) => p.category === filter);
  }, [filter, products]);


  return (
    <div className="flex flex-col">

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 py-5 md:gap-5 md:px-5">
        <PortalPageHeader title={CUSTOMER_PORTAL.products.title} intro={CUSTOMER_PORTAL.products.subtitle} actions={<CategoryFilterChips value={filter} onChange={setFilter} />} />

        {error ? (
          <div className="customer-cream-card-bg customer-cream-card-border rounded-[10px] border p-6 text-sm text-warm-ink">
            {error}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {filteredProducts.map((product) => (
              <SolarProductCard
                key={product.id}
                product={product}
                onAdd={() =>
                  addLineToCart({
                    productId: product.id,
                    quantity: 1,
                    name: product.name,
                    brand: product.brand ?? null,
                    category: product.category,
                    price: product.priceValue ?? null,
                    imageUrl: product.imageUrl ?? null,
                  })
                }
              />
            ))}
          </div>
        )}

        {selectedDesignProducts.length > 0 ? (
          <SelectedDesignProductsSection items={selectedDesignProducts} />
        ) : null}

        <div className="customer-cream-card-bg customer-cream-card-border rounded-[10px] border p-4">
          <MyOrders portal="customer" />
        </div>
      </main>
    </div>
  );
}
