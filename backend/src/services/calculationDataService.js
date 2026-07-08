import { calculateMarketingScenario } from '../calculations/marketingCalculator.js';
import { config } from '../config.js';
import { lookupCalculationDataForForm } from '../db/productRepository.js';

export async function lookupCalculationDataSafe({ formData, activePermission }) {
  try {
    if (activePermission && !activePermission.has_data_access) {
      return {
        source_table: config.productDataTable,
        results: [],
        product_resolutions: [],
        warning: '当前测试用户无业务部权限，未返回测算数据。'
      };
      }
      const calculationData = await lookupCalculationDataForForm({ formData, activePermission });
      const resolvedFormData = applySelectedProductNamesToForm(formData, calculationData.product_resolutions);
      const resolvedCalculationData = {
        ...calculationData,
        resolved_form_data: resolvedFormData
      };
      if (hasPendingProductResolution(calculationData)) return resolvedCalculationData;
      return {
        ...resolvedCalculationData,
        marketing_calculation: calculateMarketingScenario({
          formData: resolvedFormData,
          calculationData: resolvedCalculationData
        })
      };
  } catch (error) {
    return {
      source_table: config.productDataTable,
      results: [],
      product_resolutions: [],
      error: error.message
    };
  }
}

export function hasPendingProductResolution(calculationData = {}) {
  const resolutions = Array.isArray(calculationData.product_resolutions)
    ? calculationData.product_resolutions
    : [];
  return resolutions.some((resolution) =>
    ['needs_confirmation', 'missing'].includes(String(resolution?.status || ''))
  );
}

function selectedProductName(resolution) {
  const candidate = resolution?.selected_candidate;
  return String(candidate?.short_name || candidate?.display_name || candidate?.product_name || '').trim();
}

export function applySelectedProductNamesToForm(formData = {}, productResolutions = []) {
  if (!Array.isArray(formData.records)) {
    return {
      ...formData,
      productResolutions
    };
  }

  const confirmedResolutions = productResolutions.filter((resolution) =>
    ['auto_confirmed', 'confirmed'].includes(String(resolution?.status || ''))
  );
  const resolutionByName = new Map();
  confirmedResolutions.forEach((resolution) => {
    const selectedName = selectedProductName(resolution);
    [resolution.raw_name, selectedName]
      .map((value) => String(value || '').trim())
      .filter(Boolean)
      .forEach((value) => resolutionByName.set(value, resolution));
  });

  return {
    ...formData,
    records: formData.records.map((record) => {
      const currentName = String(record?.productName || '').trim();
      const resolution = resolutionByName.get(currentName);
      const nextName = selectedProductName(resolution);
      if (!resolution || !nextName) return record;
      return {
        ...record,
        rawProductName: String(record?.rawProductName || resolution.raw_name || currentName).trim(),
        productName: nextName,
        productSelection: resolution.selected_candidate
      };
    }),
    productResolutions
  };
}

export function markFormRecordsConfirmed(formData = {}) {
  if (!Array.isArray(formData.records)) return formData;
  return {
    ...formData,
    records: formData.records.map((record) => ({
      ...record,
      needsConfirmation: false
    }))
  };
}
