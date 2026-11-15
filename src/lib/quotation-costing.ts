export type QuotationCostingInputs = {
  costPrice: number;
  freight: number;
  unbsRate: number;
  dutyRate: number;
  financingRate: number;
  markupRate: number;
};

export type QuotationCostingResult = {
  freight: number;
  unbsAmount: number;
  dutyAmount: number;
  financingAmount: number;
  landedCost: number;
  markupAmount: number;
  unitSellingPrice: number;
};

export const DEFAULT_QUOTATION_COSTING = {
  freight: 0,
  unbsRate: 0,
  dutyRate: 0,
  financingRate: 0,
  markupRate: 20,
} as const;

export function calculateQuotationCosting(inputs: QuotationCostingInputs): QuotationCostingResult {
  const values = Object.values(inputs);
  if (values.some((value) => !Number.isFinite(value) || value < 0)) {
    throw new RangeError("Costing inputs must be finite, non-negative numbers.");
  }

  const costAfterFreight = inputs.costPrice + inputs.freight;
  const unbsAmount = (costAfterFreight * inputs.unbsRate) / 100;
  const costAfterUnbs = costAfterFreight + unbsAmount;
  const dutyAmount = (costAfterUnbs * inputs.dutyRate) / 100;
  const costAfterDuty = costAfterUnbs + dutyAmount;
  const financingAmount = (costAfterDuty * inputs.financingRate) / 100;
  const landedCost = costAfterDuty + financingAmount;
  const markupAmount = (landedCost * inputs.markupRate) / 100;

  return {
    freight: inputs.freight,
    unbsAmount,
    dutyAmount,
    financingAmount,
    landedCost,
    markupAmount,
    unitSellingPrice: landedCost + markupAmount,
  };
}
