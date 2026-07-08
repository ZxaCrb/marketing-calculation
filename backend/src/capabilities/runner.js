import { getCapability } from './registry.js';

export async function runCapability(capabilityCode, context) {
  const capability = getCapability(capabilityCode);
  const result = await capability.run(context);

  return {
    skillCode: capability.code,
    skillName: capability.name,
    capabilityCode: capability.code,
    capabilityName: capability.name,
    ...result
  };
}

export async function runSkill(skillCode, context) {
  return runCapability(skillCode, context);
}
