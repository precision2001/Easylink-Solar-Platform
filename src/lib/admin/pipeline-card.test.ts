import { describe, expect, it } from "vitest";
import type { PipelineLead } from "./leads-pipeline";
import { pipelineCardModel, pipelineProjectType } from "./pipeline-card";

const NOW = new Date("2026-11-02T00:00:00Z");

const lead = (over: Partial<PipelineLead> = {}): PipelineLead => ({
  id: "l1",
  customerName: "Elham Rahimi",
  customerEmail: null,
  customerPhone: null,
  address: "25 Gilbert Street, Colyton NSW, Australia",
  source: "Design platform",
  status: "NEW",
  stage: "NEW_LEAD",
  estimatedValue: 18400,
  createdAt: "2026-11-01T00:00:00Z",
  owner: null,
  lostReason: null,
  nextAction: { id: "t1", kind: "CALLBACK", title: "Call back", dueAt: "2026-11-03T00:00:00Z", overdue: false },
  respondBy: null,
  responseOverdue: false,
  ...over,
});

describe("pipelineProjectType", () => {
  it("uses an explicit project or property type when the lead has one", () => {
    expect(pipelineProjectType(lead({ projectType: "Apartment Complex Solar" }))).toBe("apartments");
    expect(pipelineProjectType(lead({ propertyType: "commercial" }))).toBe("commercial");
    expect(pipelineProjectType(lead({ property: "Solar Farm" }))).toBe("farm");
    expect(pipelineProjectType(lead({ projectType: "Home Battery" }))).toBe("battery");
    expect(pipelineProjectType(lead({ projectType: "Solar + Battery Extension" }))).toBe("solarBattery");
  });

  it("reads project keywords from the source or address", () => {
    expect(pipelineProjectType(lead({ source: "Apartment enquiry" }))).toBe("apartments");
    expect(pipelineProjectType(lead({ source: "Commercial website" }))).toBe("commercial");
    expect(pipelineProjectType(lead({ address: "Dubbo solar farm NSW" }))).toBe("farm");
    expect(pipelineProjectType(lead({ source: "Home battery quote" }))).toBe("battery");
    expect(pipelineProjectType(lead({ source: "Solar + battery extension" }))).toBe("solarBattery");
  });

  it("falls back to live system size and battery capacity", () => {
    expect(
      pipelineProjectType(
        lead({
          roofDesign: {
            status: "READY",
            address: "",
            panelCount: 12,
            panelWatts: 440,
            systemKw: 6.6,
            orientation: "PORTRAIT",
            faceCount: 1,
            roofAreaM2: 40,
            message: null,
            updatedAt: "2026-11-01T00:00:00Z",
          },
        }),
      ),
    ).toBe("residential");
    expect(
      pipelineProjectType(
        lead({
          roofDesign: {
            status: "READY",
            address: "",
            panelCount: 50,
            panelWatts: 440,
            systemKw: 22,
            orientation: "PORTRAIT",
            faceCount: 2,
            roofAreaM2: 80,
            message: null,
            updatedAt: "2026-11-01T00:00:00Z",
          },
        }),
      ),
    ).toBe("apartments");
    expect(
      pipelineProjectType(
        lead({
          roofDesign: {
            status: "READY",
            address: "",
            panelCount: 80,
            panelWatts: 440,
            systemKw: 40,
            orientation: "PORTRAIT",
            faceCount: 3,
            roofAreaM2: 120,
            message: null,
            updatedAt: "2026-11-01T00:00:00Z",
          },
        }),
      ),
    ).toBe("commercial");
    expect(
      pipelineProjectType(
        lead({
          roofDesign: {
            status: "READY",
            address: "",
            panelCount: 400,
            panelWatts: 440,
            systemKw: 150,
            orientation: "LANDSCAPE",
            faceCount: 8,
            roofAreaM2: 900,
            message: null,
            updatedAt: "2026-11-01T00:00:00Z",
          },
        }),
      ),
    ).toBe("farm");
    expect(pipelineProjectType(lead({ batteryKwh: 10.6, estimatedValue: null }))).toBe("battery");
    expect(
      pipelineProjectType(
        lead({
          batteryKwh: 13.5,
          roofDesign: {
            status: "READY",
            address: "",
            panelCount: 16,
            panelWatts: 440,
            systemKw: 7.2,
            orientation: "PORTRAIT",
            faceCount: 1,
            roofAreaM2: 50,
            message: null,
            updatedAt: "2026-11-01T00:00:00Z",
          },
        }),
      ),
    ).toBe("solarBattery");
  });
});

describe("pipelineCardModel", () => {
  it("maps live lead fields and never invents mock-up figures", () => {
    const model = pipelineCardModel(
      lead({
        customerName: "Priya Shah",
        estimatedValue: 22100,
        rating: 4.6,
        reviewCount: 18,
        droneCleaning: true,
        roofDesign: {
          status: "READY",
          address: "",
          panelCount: 15,
          panelWatts: 440,
          systemKw: 6.6,
          orientation: "PORTRAIT",
          faceCount: 1,
          roofAreaM2: 42,
          message: null,
          updatedAt: "2026-11-01T00:00:00Z",
        },
      }),
      NOW,
    );
    expect(model.customerName).toBe("Priya Shah");
    expect(model.location).toBe("Colyton NSW");
    expect(model.typeLabel).toBe("Residential Solar");
    expect(model.metrics[0]).toMatchObject({ value: "4.6", hint: "18 reviews" });
    expect(model.metrics[1]?.value).toBe("6.6 kW");
    expect(model.metrics[2]?.value).toBe("$22,100");
    expect(pipelineCardModel(lead({ estimatedValue: 186000 }), NOW).metrics[2]?.value).toBe("$186k");
    expect(pipelineCardModel(lead({ estimatedValue: 98000 }), NOW).valueLabel).toBe("$98k");
    expect(model.droneCleaning).toBe(true);
    expect(model.overdue).toBe(false);
  });

  it("marks overdue work from the lead's own due dates", () => {
    const model = pipelineCardModel(
      lead({
        nextAction: { id: "t1", kind: "CALLBACK", title: "Call back", dueAt: "2026-11-01T00:00:00Z", overdue: true },
      }),
      NOW,
    );
    expect(model.overdue).toBe(true);
    expect(model.overdueLabel).toBe("OVERDUE");
    expect(model.dueText).toMatch(/^Overdue/);
  });

  it("leaves capacity blank when the lead has no system size", () => {
    const model = pipelineCardModel(lead({ estimatedValue: null, roofDesign: null }), NOW);
    expect(model.metrics[1]?.value).toBe("—");
    expect(model.ratingLabel).toBe("—");
  });
});
