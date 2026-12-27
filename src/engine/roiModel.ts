/**
 * Five-year business case: authorised-push-payment (APP) fraud avoided plus
 * neuro-inclusive false declines removed. Defaults are deliberately
 * conservative and labelled as an illustrative mid-size retail bank; every
 * parameter is editable in the UI.
 *
 * Regulatory anchors (for the reimbursement share and hold mechanics):
 *  - UK PSR PS23/3 (mandatory APP reimbursement, 50:50 sending/receiving PSP split, from 7 Oct 2024)
 *  - UK PSR PS24/7 (maximum reimbursement limit set at £85,000)
 *  - HKMA "Money Safe" (customer-opt-in fund protection, 2025)
 *  - MAS Shared Responsibility Framework (Singapore, from 16 Dec 2024)
 */
import type { RoiInputs, RoiResult, RoiYear } from '../types/kinetrust';

export const DEFAULT_ROI_INPUTS: RoiInputs = {
  customers: 1_000_000,
  annualAppFraudLossUsd: 18_000_000,
  coercedShare: 0.4,
  interceptionRate: 0.35,
  bankReimbursementShare: 0.5,
  motorConditionPrevalence: 0.03,
  legacyFalseDeclinesPerYear: 2,
  costPerFalseDeclineUsd: 18,
  falseDeclineReduction: 0.6,
  annualPlatformCostUsd: 450_000,
  integrationCostUsd: 600_000,
  discountRate: 0.08,
};

/** Year-1 adoption ramp; full effect from year 2. */
export const ADOPTION_RAMP = [0.6, 1, 1, 1, 1];

export const ROI_ASSUMPTION_KEYS = [
  'roi.assumption.illustrative',
  'roi.assumption.reimbursement',
  'roi.assumption.ramp',
  'roi.assumption.prevalence',
  'roi.assumption.noUpside',
];

const clamp01 = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
const nonNeg = (v: number) => (Number.isFinite(v) ? Math.max(0, v) : 0);
const clampRate = (v: number) => (Number.isFinite(v) ? Math.min(0.5, Math.max(0, v)) : 0);

export function computeRoi(raw: RoiInputs = DEFAULT_ROI_INPUTS): RoiResult {
  const i: RoiInputs = {
    customers: nonNeg(raw.customers),
    annualAppFraudLossUsd: nonNeg(raw.annualAppFraudLossUsd),
    coercedShare: clamp01(raw.coercedShare),
    interceptionRate: clamp01(raw.interceptionRate),
    bankReimbursementShare: clamp01(raw.bankReimbursementShare),
    motorConditionPrevalence: clamp01(raw.motorConditionPrevalence),
    legacyFalseDeclinesPerYear: nonNeg(raw.legacyFalseDeclinesPerYear),
    costPerFalseDeclineUsd: nonNeg(raw.costPerFalseDeclineUsd),
    falseDeclineReduction: clamp01(raw.falseDeclineReduction),
    annualPlatformCostUsd: nonNeg(raw.annualPlatformCostUsd),
    integrationCostUsd: nonNeg(raw.integrationCostUsd),
    discountRate: clampRate(raw.discountRate),
  };
  const fraudFull = i.annualAppFraudLossUsd * i.coercedShare * i.interceptionRate * i.bankReimbursementShare;
  const protectedCustomers = i.customers * i.motorConditionPrevalence;
  const declineFull = protectedCustomers * i.legacyFalseDeclinesPerYear * i.costPerFalseDeclineUsd * i.falseDeclineReduction;

  const years: RoiYear[] = [];
  let cumulativeExact = 0;
  let cumulativeRounded = 0;
  let npv = 0;
  let totalBenefit = 0;
  let totalCost = 0;
  let paybackMonths: number | null = null;
  for (let y = 1; y <= 5; y++) {
    const ramp = ADOPTION_RAMP[y - 1];
    const fraud = fraudFull * ramp;
    const decline = declineFull * ramp;
    const cost = i.annualPlatformCostUsd + (y === 1 ? i.integrationCostUsd : 0);
    const net = fraud + decline - cost;
    // Payback: integration cost lands at month 0; benefits and run costs accrue evenly by month.
    const monthlyNet = (fraud + decline - i.annualPlatformCostUsd) / 12;
    if (paybackMonths === null && monthlyNet > 0) {
      const startOfYear = y === 1 ? -i.integrationCostUsd : cumulativeExact;
      const m = -startOfYear / monthlyNet;
      if (m <= 12) paybackMonths = Math.round(((y - 1) * 12 + Math.max(0, m)) * 10) / 10;
    }
    cumulativeExact += net;
    const fraudR = Math.round(fraud);
    const declineR = Math.round(decline);
    const costR = Math.round(cost);
    const netR = fraudR + declineR - costR;
    cumulativeRounded += netR;
    npv += netR / (1 + i.discountRate) ** y;
    totalBenefit += fraudR + declineR;
    totalCost += costR;
    years.push({
      year: y,
      fraudSavingsUsd: fraudR,
      falseDeclineSavingsUsd: declineR,
      costUsd: costR,
      netUsd: netR,
      cumulativeNetUsd: cumulativeRounded,
    });
  }
  const roiMultiple = totalCost > 0 ? Math.round((totalBenefit / totalCost) * 100) / 100 : 0;
  return {
    years,
    fiveYearNetUsd: cumulativeRounded,
    npvUsd: Math.round(npv),
    roiMultiple,
    paybackMonths,
    customersProtectedPerYear: Math.round(protectedCustomers * i.falseDeclineReduction),
    assumptions: ROI_ASSUMPTION_KEYS,
  };
}
