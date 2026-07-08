import { capabilityCatalog, getCapabilityDefinition } from './catalog.js';
import { generalChatCapability } from './generalChat/index.js';
import { marketingCalculationCapability } from './marketingCalculation/index.js';
import { policyQaCapability } from './policyQa/index.js';
import { productQueryCapability } from './productQuery/index.js';

const capabilityImplementations = {
  [generalChatCapability.code]: generalChatCapability,
  [marketingCalculationCapability.code]: marketingCalculationCapability,
  [policyQaCapability.code]: policyQaCapability,
  [productQueryCapability.code]: productQueryCapability
};

export const capabilityRegistry = Object.fromEntries(
  capabilityCatalog.map((definition) => {
    const implementation = capabilityImplementations[definition.code];
    return [
      definition.code,
      {
        ...definition,
        ...implementation,
        ...definition
      }
    ];
  })
);

export function getCapability(capabilityCode) {
  const capability = capabilityRegistry[capabilityCode];
  if (!capability) {
    const error = new Error(`Unknown capability: ${capabilityCode}`);
    error.statusCode = 400;
    throw error;
  }
  if (typeof capability.run !== 'function') {
    const error = new Error(`Capability is not implemented: ${capabilityCode}`);
    error.statusCode = 500;
    throw error;
  }
  return capability;
}

export function getSkill(skillCode) {
  try {
    return getCapability(skillCode);
  } catch (error) {
    if (error.message?.startsWith('Unknown capability:')) {
      const skillError = new Error(`Unknown skill: ${skillCode}`);
      skillError.statusCode = error.statusCode;
      throw skillError;
    }
    throw error;
  }
}

export function listCapabilities() {
  return capabilityCatalog.map((definition) => {
    const capability = getCapabilityDefinition(definition.code) || definition;
    return {
      code: capability.code,
      name: capability.name,
      functionName: capability.functionName,
      description: capability.description,
      whenToUse: capability.whenToUse,
      whenNotToUse: capability.whenNotToUse,
      examples: capability.examples,
      routingKeywords: capability.routingKeywords,
      artifactTypes: capability.artifactTypes,
      formShape: capability.formShape,
      requiredRules: capability.requiredRules
    };
  });
}

export function listSkills() {
  return listCapabilities();
}
