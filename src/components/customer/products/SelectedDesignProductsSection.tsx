import { CustomerSectionHeader } from "@/components/customer/CustomerSectionHeader";
import type { DesignSummaryItem } from "./types";
import Icon from "@/components/ui/Icons";

type Props = {
  items: DesignSummaryItem[];
};

export function SelectedDesignProductsSection({ items }: Props) {
  return (
    <section className="customer-cream-card-bg customer-cream-card-border overflow-hidden rounded-[10px] border">
      <CustomerSectionHeader
        variant="cream"
        title="Products in your selected design"
        icon={
          <Icon
            name="CheckCircle"
            className="size-4 shrink-0 text-success"
            aria-hidden
          />
        }
      />
      <div className="grid grid-cols-1 gap-3 p-6 md:grid-cols-2">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex min-h-[68px] items-center gap-3 rounded-[16px] bg-[#FFF6DA] px-4 py-3"
          >
            <div className="customer-gradient-accent-v flex size-11 shrink-0 items-center justify-center rounded-lg">
              <Icon
                name={item.icon === "sun" ? "MyDesignSun" : "MyDesignsInverter"}
                className="size-5 shrink-0 text-black"
                aria-hidden
              />
            </div>
            <div className="min-w-0 flex-1">
              <p
                className="text-[17px] font-semibold leading-snug"
              >
                {item.name}
              </p>
              <p
                className="text-[15px] text-warm-gray"
              >
                {item.detail}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
