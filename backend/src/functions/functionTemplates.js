import { getSkill, listSkills } from '../capabilities/registry.js';

function skillToFunctionTemplate(skill) {
  return {
    function_code: skill.code,
    function_name: skill.functionName || skill.name,
    description: skill.description,
    form_shape: skill.formShape || {},
    required_rules: skill.requiredRules || []
  };
}

export function getFunctionTemplate(functionCode = 'general_chat') {
  try {
    return skillToFunctionTemplate(getSkill(functionCode));
  } catch {
    return skillToFunctionTemplate(getSkill('general_chat'));
  }
}

export function listFunctionTemplates() {
  return listSkills().map(({ code, functionName, name, description }) => ({
    function_code: code,
    function_name: functionName || name,
    description
  }));
}
