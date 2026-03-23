/**
 * Client HTTP abstrait — remplacer par l’API réelle (OAuth, pagination, etc.).
 */
export type ExternalMonthlyLinePayload = {
  externalWorkCode: string;
  supplierCostEuro: number;
  clientInvoicedExVatEuro: number;
  advanceAmortizationEuro: number;
};

export type ExternalMonthlyProjectPayload = {
  period: string; // YYYY-MM
  lines: ExternalMonthlyLinePayload[];
};

export interface ExternalApiClient {
  fetchMonthlyProjectActuals(params: {
    projectExternalId: string;
    period: string;
  }): Promise<ExternalMonthlyProjectPayload>;
}

/** Implémentation factice pour développement / tests d’intégration. */
export function createMockExternalApiClient(
  factory: (params: { projectExternalId: string; period: string }) => ExternalMonthlyProjectPayload,
): ExternalApiClient {
  return {
    async fetchMonthlyProjectActuals(params) {
      return factory(params);
    },
  };
}
