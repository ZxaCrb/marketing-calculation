import { fillFormWithAgent } from '../../agents/formFillerAgent.js';
import { validateForm } from '../../forms/formValidator.js';
import { mergeFormData } from '../../forms/formMerger.js';
import { hasPendingProductResolution, lookupCalculationDataSafe } from '../../services/calculationDataService.js';

const CAPABILITY_CODE = 'marketing_calculation';

export const marketingCalculationCapability = {
  code: CAPABILITY_CODE,
  async run({ session, template, message }) {
    const isolatedSession = {
      ...session,
      formData: {}
    };
    const agentResult = await fillFormWithAgent({ session: isolatedSession, template, message });
    const draftedFormData = mergeFormData({}, agentResult.formPatch);
    const validation = validateForm(CAPABILITY_CODE, draftedFormData);
    const missingFields = [...new Set([...(agentResult.missingFields || []), ...validation.missingFields])];
    const draftStatus = missingFields.length
      ? 'clarifying'
      : agentResult.status === 'confirming'
        ? 'confirming'
        : validation.status;
    const calculationData = await lookupCalculationDataSafe({
      formData: draftedFormData,
      activePermission: session.activePermission
    });
    const formData = calculationData.resolved_form_data || draftedFormData;
    const status = hasPendingProductResolution(calculationData) ? 'clarifying' : draftStatus;
    const assistantReply =
      status === 'confirming' && !agentResult.parseError
        ? agentResult.assistantReply || '\u6211\u5df2\u7ecf\u6574\u7406\u597d\u4e00\u7248\u6d4b\u7b97\u4fe1\u606f\uff0c\u8bf7\u4f60\u770b\u4e00\u4e0b\u6709\u6ca1\u6709\u9700\u8981\u4fee\u6539\u7684\u5730\u65b9\u3002'
        : agentResult.assistantReply;

    return {
      assistantReply,
      status,
      formData,
      calculationData,
      missingFields,
      uncertainFields: agentResult.uncertainFields,
      parseError: agentResult.parseError,
      raw: agentResult.raw,
      artifacts: [
        {
          type: 'marketing_calculation_table',
          title: 'Marketing calculation draft',
          status,
          payload: formData,
          result: calculationData,
          metadata: {
            missingFields,
            uncertainFields: agentResult.uncertainFields,
            productResolutions: calculationData.product_resolutions || []
          }
        }
      ]
    };
  }
};
