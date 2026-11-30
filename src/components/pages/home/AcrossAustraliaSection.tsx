import { AustraliaCoverage } from "@/components/shared/coverage/AustraliaCoverage";

export function AcrossAustraliaSection() {
  return (
    <AustraliaCoverage
      id="across-australia"
      title={
        <>
          Solar installed <span className="hl">across Australia.</span>
        </>
      }
      lead="We are actively installing in all regions across the continent. From Perth to Sydney, Brisbane to Melbourne, our solar site hubs and network of certified installers bring quality solar solutions wherever you are."
    />
  );
}
