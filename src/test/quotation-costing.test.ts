import { describe, expect, it } from "vitest";
import { calculateQuotationCosting } from "@/lib/quotation-costing";

describe("quotation costing", () => {
  it("applies markup to landed cost when no additional costs are set", () => {
    const result = calculateQuotationCosting({
      costPrice: 1_000,
      freight: 0,
      unbsRate: 0,
      dutyRate: 0,
      financingRate: 0,
      markupRate: 20,
    });

    expect(result.landedCost).toBe(1_000);
    expect(result.unitSellingPrice).toBe(1_200);
  });

  it("adds percentage costs in sequence before applying markup", () => {
    const result = calculateQuotationCosting({
      costPrice: 100,
      freight: 10,
      unbsRate: 15,
      dutyRate: 10,
      financingRate: 5,
      markupRate: 20,
    });

    expect(result.freight).toBe(10);
    expect(result.unbsAmount).toBe(16.5);
    expect(result.dutyAmount).toBe(12.65);
    expect(result.financingAmount).toBe(6.9575);
    expect(result.landedCost).toBeCloseTo(146.1075);
    expect(result.markupAmount).toBeCloseTo(29.2215);
    expect(result.unitSellingPrice).toBeCloseTo(175.329);
  });

  it("rejects negative or non-finite costing inputs", () => {
    expect(() =>
      calculateQuotationCosting({
        costPrice: 100,
        freight: 0,
        unbsRate: -1,
        dutyRate: 0,
        financingRate: 0,
        markupRate: 20,
      }),
    ).toThrow(RangeError);
    expect(() =>
      calculateQuotationCosting({
        costPrice: Number.NaN,
        freight: 0,
        unbsRate: 0,
        dutyRate: 0,
        financingRate: 0,
        markupRate: 20,
      }),
    ).toThrow(RangeError);
  });
});
