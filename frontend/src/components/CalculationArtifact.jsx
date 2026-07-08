import {
  activityToType,
  buildTaskRows,
  buildTaskSummaries,
  normalizeRecords
} from '../lib/calculationView.js';
import { DraftEditor } from './DraftEditor.jsx';

export function CalculationArtifact({ artifact, currentUsername, activePermission, saving, onChange, onConfirm }) {
  const formData = artifact.payload || {};
  const records = normalizeRecords(formData);
  const rows = buildTaskRows(records);
  const summaries = buildTaskSummaries(rows);
  const missingFields = (artifact.missingFields || []).filter((field) => !String(field || '').includes('需要确认'));
  const productResolutions = Array.isArray(formData.productResolutions)
    ? formData.productResolutions
    : Array.isArray(artifact.metadata?.productResolutions)
      ? artifact.metadata.productResolutions
      : Array.isArray(artifact.result?.product_resolutions)
        ? artifact.result.product_resolutions
        : [];

  function updatePayload(nextPayload) {
    onChange(artifact.id, nextPayload);
  }

  function createMainRecord(groupId) {
    return {
      productName: '',
      type: activityToType('\u642d\u8d60', true),
      quantity: '',
      unit: '\u4ef6',
      price: null,
      groupId,
      needsConfirmation: false,
      manual: true,
      note: ''
    };
  }

  function createActivityRecord(groupId) {
    return {
      productName: '',
      type: activityToType('\u642d\u8d60', false),
      quantity: '',
      unit: '\u4ef6',
      price: null,
      groupId,
      needsConfirmation: false,
      manual: true,
      note: ''
    };
  }

  function nextGroupId() {
    const maxGroupNo = records.reduce((max, record) => {
      const match = String(record.groupId || '').match(/group_(\d+)/u);
      const value = match ? Number(match[1]) : 0;
      return Number.isFinite(value) ? Math.max(max, value) : max;
    }, 0);
    return `group_${maxGroupNo + 1}`;
  }

  function addGroup() {
    const groupId = nextGroupId();
    updatePayload({
      ...formData,
      records: [...records, createMainRecord(groupId), createActivityRecord(groupId)]
    });
  }

  function addMainProduct(groupId) {
    updatePayload({
      ...formData,
      records: [...records, createMainRecord(groupId)]
    });
  }

  function addActivity(groupId) {
    updatePayload({
      ...formData,
      records: [...records, createActivityRecord(groupId)]
    });
  }

  function deleteManualRecord(recordIndex) {
    if (!records[recordIndex]?.manual) return;
    updatePayload({
      ...formData,
      records: records.filter((_, index) => index !== recordIndex)
    });
  }

  function deleteManualGroup(groupId) {
    const groupRecords = records.filter((record) => record.groupId === groupId);
    if (!groupRecords.length || groupRecords.some((record) => !record.manual)) return;
    updatePayload({
      ...formData,
      records: records.filter((record) => record.groupId !== groupId)
    });
  }

  function updateRecord(index, key, value) {
    const nextRecords = records.map((record, recordIndex) =>
      recordIndex === index ? { ...record, [key]: value } : record
    );
    updatePayload({
      ...formData,
      records: nextRecords
    });
  }

  function updateRecordPatch(index, patch) {
    const nextRecords = records.map((record, recordIndex) =>
      recordIndex === index ? { ...record, ...patch } : record
    );
    updatePayload({
      ...formData,
      records: nextRecords
    });
  }

  function updateTaskRow(row, field, value) {
    if (field === 'mainProduct') updateRecord(value.recordIndex, 'productName', value.value);
    if (field === 'mainQuantity') updateRecord(value.recordIndex, 'quantity', value.value === '' ? '' : Number(value.value));
    if (field === 'mainUnit') updateRecord(value.recordIndex, 'unit', value.value);
    if (field === 'activity') {
      const nextType = activityToType(value, false);
      if (value === '\u56fa\u6295') {
        updateRecordPatch(row.activityRecordIndex, {
          type: nextType,
          productName: '\u56fa\u5b9a\u6295\u5165',
          quantity: '',
          unit: ''
        });
      } else {
        updateRecord(row.activityRecordIndex, 'type', nextType);
      }
    }
    if (field === 'activityTarget') updateRecord(row.activityRecordIndex, 'productName', value);
    if (field === 'activityQuantity') updateRecord(row.activityRecordIndex, 'quantity', value === '' ? '' : Number(value));
    if (field === 'activityUnit') updateRecord(row.activityRecordIndex, 'unit', value);
    if (field === 'amount') updateRecord(row.activityRecordIndex, 'price', value === '' ? null : Number(value));
    if (field === 'note') updateRecord(row.activityRecordIndex, 'note', value);
  }

  function productNameFromCandidate(candidate) {
    if (typeof candidate === 'string') return candidate;
    return candidate?.short_name || candidate?.display_name || candidate?.product_name || candidate?.product_code || '';
  }

  function resolveProductChoice(productName, selectedCandidate) {
    const sourceName = String(productName || '').trim();
    const nextName = String(productNameFromCandidate(selectedCandidate) || '').trim();
    if (!sourceName || !nextName) return;
    const candidate =
      typeof selectedCandidate === 'string'
        ? { display_name: nextName, short_name: nextName, match_type: 'manual' }
        : selectedCandidate;
    const nextProductResolutions = productResolutions.map((resolution) =>
      String(resolution.raw_name || '').trim() === sourceName
        ? {
            ...resolution,
            status: 'confirmed',
            selected_candidate: candidate
          }
        : resolution
    );
    const nextRecords = records.map((record) =>
      String(record.productName || '').trim() === sourceName ? { ...record, productName: nextName } : record
    );
    updatePayload({
      ...formData,
      records: nextRecords,
      productResolutions: nextProductResolutions
    });
  }

  return (
    <DraftEditor
      rows={rows}
      summaries={summaries}
      missingFields={missingFields}
      productResolutions={productResolutions}
      calculationData={artifact.result}
      status={artifact.status}
      currentUsername={currentUsername}
      activePermission={activePermission}
      saving={saving}
      onChange={updateTaskRow}
      onAddGroup={addGroup}
      onAddMainProduct={addMainProduct}
      onAddActivity={addActivity}
      onDeleteRecord={deleteManualRecord}
      onDeleteGroup={deleteManualGroup}
      onResolveProductChoice={resolveProductChoice}
      onConfirmAll={() => onConfirm(artifact)}
    />
  );
}
