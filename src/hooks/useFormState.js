import { useState, useEffect, useRef } from 'react';
import {
  DEFAULT_MASTER_FIELDS,
  DEFAULT_HIDDEN_COMMANDS,
  DEFAULT_HEADER,
  DEFAULT_BODY,
  DEFAULT_FOOTER,
  DEFAULT_VIS_CONDITIONS,
  COMMAND_LABELS,
  SP_COLUMN_SCHEMA,
  SP_ROW_SCHEMA,
  BUNDLE_SCHEMA,
  DRAFT_STORAGE_KEY,
  PRESETS_STORAGE_KEY,
  readStorage,
  writeStorage,
  buildVisibilityFormula,
  parseMsFontClass,
  sanitizeInternalName,
  diagnoseJsonError,
  generateId
} from '../lib/formUtils';

export {
  DEFAULT_MASTER_FIELDS,
  DEFAULT_HIDDEN_COMMANDS
};

const defaultVisibilityRules = () => ([
  {
    id: 1,
    targetField: 'Status',
    logicalOperator: 'AND',
    conditions: DEFAULT_VIS_CONDITIONS
  }
]);

const resolveInitialVisibilityRules = (source) => {
  if (Array.isArray(source?.visibilityRules) && source.visibilityRules.length > 0) {
    return source.visibilityRules;
  }
  return [
    {
      id: 1,
      targetField: source?.visTargetField || 'Status',
      logicalOperator: source?.visLogicalOperator || 'AND',
      conditions: source?.visConditions?.length ? source.visConditions : DEFAULT_VIS_CONDITIONS
    }
  ];
};

const emptyDraft = () => ({
  masterFields: DEFAULT_MASTER_FIELDS,
  headerContainers: DEFAULT_HEADER,
  bodySections: DEFAULT_BODY,
  footerContainers: DEFAULT_FOOTER,
  visibilityRules: defaultVisibilityRules(),
  activeVisRuleId: 1,
  hiddenCommands: DEFAULT_HIDDEN_COMMANDS,
  commandConfigs: {},
  customCommands: []
});

export const useFormState = () => {
  const draft = readStorage(DRAFT_STORAGE_KEY, null);
  const initial = draft && typeof draft === 'object' ? { ...emptyDraft(), ...draft } : emptyDraft();
  const initialVisibilityRules = resolveInitialVisibilityRules(initial);
  const initialActiveVisRuleId = initial.activeVisRuleId || initialVisibilityRules[0]?.id || 1;

  const [masterFields, setMasterFields] = useState(initial.masterFields?.length ? initial.masterFields : DEFAULT_MASTER_FIELDS);
  const [customFieldName, setCustomFieldName] = useState('');
  const [customFieldLabel, setCustomFieldLabel] = useState('');
  const [customFieldType, setCustomFieldType] = useState('text');
  const [customFieldChoices, setCustomFieldChoices] = useState('');

  const [headerContainers, setHeaderContainers] = useState(initial.headerContainers?.length ? initial.headerContainers : DEFAULT_HEADER);
  const [bodySections, setBodySections] = useState(initial.bodySections?.length ? initial.bodySections : DEFAULT_BODY);
  const [footerContainers, setFooterContainers] = useState(initial.footerContainers?.length ? initial.footerContainers : DEFAULT_FOOTER);

  const [visibilityRules, setVisibilityRules] = useState(initialVisibilityRules);
  const [activeVisRuleId, setActiveVisRuleId] = useState(initialActiveVisRuleId);
  const [hiddenCommands, setHiddenCommands] = useState({ ...DEFAULT_HIDDEN_COMMANDS, ...initial.hiddenCommands });
  const [commandConfigs, setCommandConfigs] = useState(initial.commandConfigs || {});
  const [customCommands, setCustomCommands] = useState(initial.customCommands || []);

  const activeVisRule = visibilityRules.find((r) => r.id === activeVisRuleId) || visibilityRules[0] || defaultVisibilityRules()[0];
  const visTargetField = activeVisRule.targetField;
  const visLogicalOperator = activeVisRule.logicalOperator;
  const visConditions = activeVisRule.conditions;

  const skipPersist = useRef(true);

  // Undo / Redo history stack
  const initialSnap = {
    masterFields: initial.masterFields?.length ? initial.masterFields : DEFAULT_MASTER_FIELDS,
    headerContainers: initial.headerContainers?.length ? initial.headerContainers : DEFAULT_HEADER,
    bodySections: initial.bodySections?.length ? initial.bodySections : DEFAULT_BODY,
    footerContainers: initial.footerContainers?.length ? initial.footerContainers : DEFAULT_FOOTER,
    visibilityRules: initialVisibilityRules,
    activeVisRuleId: initialActiveVisRuleId,
    hiddenCommands: { ...DEFAULT_HIDDEN_COMMANDS, ...initial.hiddenCommands },
    commandConfigs: initial.commandConfigs || {},
    customCommands: initial.customCommands || []
  };

  const historyRef = useRef([initialSnap]);
  const historyIndexRef = useRef(0);
  const isTimeTravelingRef = useRef(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const applySnapshot = (snap) => {
    if (!snap) return;
    isTimeTravelingRef.current = true;
    if (snap.masterFields) setMasterFields(snap.masterFields);
    if (snap.headerContainers) setHeaderContainers(snap.headerContainers);
    if (snap.bodySections) setBodySections(snap.bodySections);
    if (snap.footerContainers) setFooterContainers(snap.footerContainers);
    if (snap.visibilityRules) {
      setVisibilityRules(snap.visibilityRules);
      if (snap.activeVisRuleId) setActiveVisRuleId(snap.activeVisRuleId);
    }
    if (snap.hiddenCommands) setHiddenCommands(snap.hiddenCommands);
    if (snap.commandConfigs) setCommandConfigs(snap.commandConfigs);
    if (snap.customCommands) setCustomCommands(snap.customCommands);
  };

  const undo = () => {
    if (historyIndexRef.current > 0) {
      const targetIndex = historyIndexRef.current - 1;
      historyIndexRef.current = targetIndex;
      applySnapshot(historyRef.current[targetIndex]);
      setCanUndo(targetIndex > 0);
      setCanRedo(targetIndex < historyRef.current.length - 1);
    }
  };

  const redo = () => {
    if (historyIndexRef.current < historyRef.current.length - 1) {
      const targetIndex = historyIndexRef.current + 1;
      historyIndexRef.current = targetIndex;
      applySnapshot(historyRef.current[targetIndex]);
      setCanUndo(targetIndex > 0);
      setCanRedo(targetIndex < historyRef.current.length - 1);
    }
  };

  useEffect(() => {
    const currentSnap = {
      masterFields,
      headerContainers,
      bodySections,
      footerContainers,
      visibilityRules,
      activeVisRuleId,
      hiddenCommands,
      commandConfigs,
      customCommands
    };

    if (skipPersist.current) {
      skipPersist.current = false;
      return;
    }

    if (isTimeTravelingRef.current) {
      isTimeTravelingRef.current = false;
      writeStorage(DRAFT_STORAGE_KEY, currentSnap);
      return;
    }

    const snapString = JSON.stringify(currentSnap);
    const lastSnapString = historyRef.current[historyIndexRef.current]
      ? JSON.stringify(historyRef.current[historyIndexRef.current])
      : null;

    if (snapString !== lastSnapString) {
      const newHistory = historyRef.current.slice(0, historyIndexRef.current + 1);
      newHistory.push(currentSnap);
      if (newHistory.length > 50) newHistory.shift();
      historyRef.current = newHistory;
      historyIndexRef.current = newHistory.length - 1;
      setCanUndo(historyIndexRef.current > 0);
      setCanRedo(false);
    }

    writeStorage(DRAFT_STORAGE_KEY, currentSnap);
  }, [
    masterFields,
    headerContainers,
    bodySections,
    footerContainers,
    visibilityRules,
    activeVisRuleId,
    hiddenCommands,
    commandConfigs,
    customCommands
  ]);

  const addCustomField = () => {
    const rawTrimmed = customFieldName.trim();
    if (!rawTrimmed) return { success: false, error: 'Internal name is required.' };
    const nameTrimmed = sanitizeInternalName(rawTrimmed);
    if (!nameTrimmed) {
      return { success: false, error: 'Internal name must contain letters, numbers, or underscores.' };
    }
    const labelTrimmed = customFieldLabel.trim() || rawTrimmed;
    if (masterFields.some((f) => f.name.toLowerCase() === nameTrimmed.toLowerCase())) {
      return { success: false, error: 'A field with that internal name already exists.' };
    }

    const parsedChoices = customFieldType === 'choice'
      ? customFieldChoices.split(/[\n,]+/).map((c) => c.trim()).filter(Boolean)
      : [];

    const newField = {
      name: nameTrimmed,
      label: labelTrimmed,
      type: customFieldType,
      ...(parsedChoices.length > 0 ? { choices: parsedChoices } : {})
    };

    setMasterFields((prev) => {
      if (prev.some((f) => f.name.toLowerCase() === nameTrimmed.toLowerCase())) return prev;
      return [...prev, newField];
    });
    setCustomFieldName('');
    setCustomFieldLabel('');
    setCustomFieldChoices('');
    return { success: true };
  };

  const updateFieldChoices = (fieldName, choicesInput) => {
    const parsed = Array.isArray(choicesInput)
      ? choicesInput.map((c) => String(c).trim()).filter(Boolean)
      : String(choicesInput || '').split(/[\n,]+/).map((c) => c.trim()).filter(Boolean);
    setMasterFields((prev) =>
      prev.map((f) => (f.name === fieldName ? { ...f, choices: parsed } : f))
    );
  };

  const removeCustomField = (fieldName) => {
    setMasterFields((prev) => prev.filter((f) => f.name !== fieldName));
    setBodySections((prev) => prev.map((sec) => ({
      ...sec,
      fields: sec.fields.filter((f) => f !== fieldName)
    })));
  };

  const bulkImportFields = (rawText) => {
    const mergeFields = (incoming) => {
      const existingNames = new Set(masterFields.map((mf) => mf.name.toLowerCase()));
      const newFields = [];
      incoming.forEach((f) => {
        const key = f.name.toLowerCase();
        if (!existingNames.has(key)) {
          existingNames.add(key);
          newFields.push(f);
        }
      });

      if (newFields.length > 0) {
        setMasterFields((prev) => {
          const prevNames = new Set(prev.map((mf) => mf.name.toLowerCase()));
          const uniqueAdditions = newFields.filter((f) => {
            const key = f.name.toLowerCase();
            if (prevNames.has(key)) return false;
            prevNames.add(key);
            return true;
          });
          return uniqueAdditions.length ? [...prev, ...uniqueAdditions] : prev;
        });
      }
      return newFields.length;
    };

    try {
      const parsed = JSON.parse(rawText);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.map((f) => {
          if (typeof f === 'string') {
            const cleanName = sanitizeInternalName(f);
            return { name: cleanName, label: f.trim() || cleanName, type: 'text' };
          }
          if (!f || typeof f !== 'object') return null;
          const rawName = String(f.name || f.Name || '').trim();
          const cleanName = sanitizeInternalName(rawName);
          const label = String(f.label || f.DisplayName || rawName || '').trim();
          return {
            name: cleanName,
            label: label || cleanName,
            type: String(f.type || f.Type || 'text').toLowerCase()
          };
        }).filter((f) => f && f.name);

        if (cleaned.length === 0) return { success: false, error: 'No valid fields found in JSON.' };
        const added = mergeFields(cleaned);
        if (added === 0) return { success: false, error: 'All listed fields already exist.' };
        return { success: true, count: added };
      }
    } catch {
      const lines = rawText.split(/[\n,]+/).map((l) => l.trim()).filter(Boolean);
      if (lines.length === 0) return { success: false, error: 'Empty input text.' };

      const cleaned = lines.map((line) => {
        const cleanName = sanitizeInternalName(line);
        return {
          name: cleanName,
          label: line,
          type: 'text'
        };
      }).filter((f) => f.name);

      if (cleaned.length === 0) return { success: false, error: 'No valid field names found.' };
      const added = mergeFields(cleaned);
      if (added === 0) return { success: false, error: 'All listed fields already exist.' };
      return { success: true, count: added };
    }
    return { success: false, error: 'JSON must be an array of fields.' };
  };

  const addHeaderContainer = () => setHeaderContainers((prev) => [
    ...prev,
    {
      id: generateId(),
      title: 'New Header Block',
      textSize: 'ms-font-xl',
      titleVis: '',
      showIcon: false,
      icon: 'Info',
      iconVis: '',
      bgColor: '#f3f2f1',
      textColor: '#323130',
      containerVis: '',
      align: 'flex-start'
    }
  ]);
  const updateHeaderContainer = (id, key, value) => setHeaderContainers((prev) => prev.map((hc) => (hc.id === id ? { ...hc, [key]: value } : hc)));
  const removeHeaderContainer = (id) => setHeaderContainers((prev) => prev.filter((hc) => hc.id !== id));

  const addBodySection = () => setBodySections((prev) => [...prev, { id: generateId(), title: 'New Section', fields: [] }]);
  const updateBodySection = (id, key, value) => setBodySections((prev) => prev.map((sec) => (sec.id === id ? { ...sec, [key]: value } : sec)));
  const removeBodySection = (id) => setBodySections((prev) => prev.filter((sec) => sec.id !== id));

  const addFieldToSection = (sectionId, fieldName) => {
    setBodySections((prev) => prev.map((sec) => {
      if (sec.id === sectionId) {
        if (sec.fields.includes(fieldName)) return sec;
        return { ...sec, fields: [...sec.fields, fieldName] };
      }
      return { ...sec, fields: sec.fields.filter((f) => f !== fieldName) };
    }));
  };

  const removeFieldFromSection = (sectionId, fieldName) => {
    setBodySections((prev) => prev.map((sec) => {
      if (sec.id === sectionId) {
        return { ...sec, fields: sec.fields.filter((f) => f !== fieldName) };
      }
      return sec;
    }));
  };

  const moveFieldInSection = (sectionId, index, direction) => {
    setBodySections((prev) => prev.map((sec) => {
      if (sec.id === sectionId) {
        const newFields = [...sec.fields];
        const temp = newFields[index];
        if (direction === 'up' && index > 0) {
          newFields[index] = newFields[index - 1];
          newFields[index - 1] = temp;
        } else if (direction === 'down' && index < newFields.length - 1) {
          newFields[index] = newFields[index + 1];
          newFields[index + 1] = temp;
        }
        return { ...sec, fields: newFields };
      }
      return sec;
    }));
  };

  const moveFieldToSection = (currentSectionId, targetSectionId, fieldName) => {
    setBodySections((prev) => prev.map((sec) => {
      if (sec.id === currentSectionId) {
        return { ...sec, fields: sec.fields.filter((f) => f !== fieldName) };
      }
      if (sec.id === targetSectionId) {
        if (sec.fields.includes(fieldName)) return sec;
        return { ...sec, fields: [...sec.fields, fieldName] };
      }
      return sec;
    }));
  };

  const reorderBodySections = (sourceIndex, targetIndex) => {
    setBodySections((prev) => {
      if (sourceIndex === targetIndex || sourceIndex < 0 || targetIndex < 0 || sourceIndex >= prev.length || targetIndex >= prev.length) {
        return prev;
      }
      const copy = [...prev];
      const [moved] = copy.splice(sourceIndex, 1);
      copy.splice(targetIndex, 0, moved);
      return copy;
    });
  };

  const reorderFieldsAcrossSections = (sourceSectionId, sourceIndex, targetSectionId, targetIndex) => {
    setBodySections((prev) => {
      const sourceSec = prev.find((s) => s.id === sourceSectionId);
      if (!sourceSec) return prev;
      const fieldName = sourceSec.fields[sourceIndex];
      if (!fieldName) return prev;

      return prev.map((sec) => {
        if (sec.id === sourceSectionId && sec.id === targetSectionId) {
          const fieldsCopy = [...sec.fields];
          const [moved] = fieldsCopy.splice(sourceIndex, 1);
          const safeTargetIndex = Math.max(0, Math.min(targetIndex, fieldsCopy.length));
          fieldsCopy.splice(safeTargetIndex, 0, moved);
          return { ...sec, fields: fieldsCopy };
        }
        if (sec.id === sourceSectionId) {
          return { ...sec, fields: sec.fields.filter((_, idx) => idx !== sourceIndex) };
        }
        if (sec.id === targetSectionId) {
          const fieldsCopy = sec.fields.filter((f) => f !== fieldName);
          const safeTargetIndex = Math.max(0, Math.min(targetIndex, fieldsCopy.length));
          fieldsCopy.splice(safeTargetIndex, 0, fieldName);
          return { ...sec, fields: fieldsCopy };
        }
        return sec;
      });
    });
  };

  const addFooterContainer = () => setFooterContainers((prev) => [
    ...prev,
    {
      id: generateId(),
      text: 'New Footer Info',
      textSize: 'ms-font-m',
      textVis: '',
      links: [],
      linksVis: '',
      bgColor: '#f3f2f1',
      textColor: '#323130',
      containerVis: '',
      align: 'left'
    }
  ]);
  const updateFooterContainer = (id, key, value) => setFooterContainers((prev) => prev.map((fc) => (fc.id === id ? { ...fc, [key]: value } : fc)));
  const removeFooterContainer = (id) => setFooterContainers((prev) => prev.filter((fc) => fc.id !== id));

  const addFooterLink = (containerId) => {
    setFooterContainers((prev) => prev.map((fc) => (fc.id === containerId ? { ...fc, links: [...(fc.links || []), { id: generateId(), text: 'New Link', url: 'https://' }] } : fc)));
  };
  const updateFooterLink = (containerId, linkId, key, value) => {
    setFooterContainers((prev) => prev.map((fc) => (fc.id === containerId ? { ...fc, links: fc.links.map((link) => (link.id === linkId ? { ...link, [key]: value } : link)) } : fc)));
  };
  const removeFooterLink = (containerId, linkId) => {
    setFooterContainers((prev) => prev.map((fc) => (fc.id === containerId ? { ...fc, links: fc.links.filter((link) => link.id !== linkId) } : fc)));
  };

  const updateActiveVisRule = (updater) => {
    setVisibilityRules((prev) => {
      const targetId = prev.some((r) => r.id === activeVisRuleId) ? activeVisRuleId : prev[0]?.id;
      return prev.map((rule) => (rule.id === targetId ? updater(rule) : rule));
    });
  };

  const setVisTargetField = (targetField) => {
    updateActiveVisRule((rule) => ({ ...rule, targetField }));
  };

  const setVisLogicalOperator = (logicalOperator) => {
    updateActiveVisRule((rule) => ({ ...rule, logicalOperator }));
  };

  const addVisibilityCondition = () => {
    updateActiveVisRule((rule) => ({
      ...rule,
      conditions: [...rule.conditions, { id: generateId(), field: 'Status', type: 'choice', condition: '==', value: 'Completed' }]
    }));
  };

  const updateVisibilityCondition = (id, key, value) => {
    updateActiveVisRule((rule) => ({
      ...rule,
      conditions: rule.conditions.map((cond) => {
        if (cond.id === id) {
          const updated = { ...cond, [key]: value };
          if (key === 'field') {
            const master = masterFields.find((f) => f.name === value);
            updated.type = master ? master.type : 'text';
            if (updated.type === 'boolean') {
              updated.value = 'true';
              if (updated.condition === '>' || updated.condition === '<' || updated.condition === '>=' || updated.condition === '<=') {
                updated.condition = '==';
              }
            }
          }
          return updated;
        }
        return cond;
      })
    }));
  };

  const removeVisibilityCondition = (id) => {
    updateActiveVisRule((rule) => ({
      ...rule,
      conditions: rule.conditions.length > 1 ? rule.conditions.filter((cond) => cond.id !== id) : rule.conditions
    }));
  };

  const addVisibilityRule = () => {
    const usedTargets = new Set(visibilityRules.map((r) => r.targetField));
    const nextTarget = masterFields.find((f) => !usedTargets.has(f.name))?.name || masterFields[0]?.name || 'Status';
    const newId = generateId();
    const newRule = {
      id: newId,
      targetField: nextTarget,
      logicalOperator: 'AND',
      conditions: [{ id: generateId(), field: 'Status', type: 'choice', condition: '==', value: 'Completed' }]
    };
    setVisibilityRules((prev) => [...prev, newRule]);
    setActiveVisRuleId(newId);
  };

  const selectVisibilityRule = (id) => {
    setActiveVisRuleId(id);
  };

  const removeVisibilityRule = (id) => {
    setVisibilityRules((prev) => {
      if (prev.length <= 1) return prev;
      const filtered = prev.filter((r) => r.id !== id);
      if (activeVisRuleId === id && filtered[0]) {
        setActiveVisRuleId(filtered[0].id);
      }
      return filtered;
    });
  };

  const handleCommandToggle = (cmd) => {
    const nextHidden = !hiddenCommands[cmd];
    setHiddenCommands((prev) => ({ ...prev, [cmd]: nextHidden }));
    setCommandConfigs((cPrev) => {
      if (!cPrev[cmd]) return cPrev;
      const updated = { ...cPrev[cmd] };
      if (nextHidden) {
        updated.hide = true;
      } else {
        delete updated.hide;
      }
      if (Object.keys(updated).length === 0) {
        const copy = { ...cPrev };
        delete copy[cmd];
        return copy;
      }
      return { ...cPrev, [cmd]: updated };
    });
  };

  const handleSelectAllCommands = () => {
    const isAllSelected = Object.keys(hiddenCommands).length > 0 && Object.values(hiddenCommands).every(Boolean);
    const nextHidden = !isAllSelected;
    setHiddenCommands((prev) =>
      Object.keys(prev).reduce((acc, key) => {
        acc[key] = nextHidden;
        return acc;
      }, {})
    );
    setCommandConfigs((cPrev) => {
      const nextConfigs = {};
      Object.entries(cPrev).forEach(([key, cfg]) => {
        const updated = { ...cfg };
        delete updated.hide;
        if (Object.keys(updated).length > 0) {
          nextConfigs[key] = updated;
        }
      });
      return nextConfigs;
    });
  };

  const handleCategoryCommandsToggle = (commandKeys, hide) => {
    const shouldHide = hide !== undefined ? hide : !commandKeys.every((k) => hiddenCommands[k]);
    setHiddenCommands((prev) => {
      const updated = { ...prev };
      commandKeys.forEach((k) => {
        updated[k] = shouldHide;
      });
      return updated;
    });
    setCommandConfigs((cPrev) => {
      const keySet = new Set(commandKeys);
      const nextConfigs = { ...cPrev };
      keySet.forEach((k) => {
        if (!nextConfigs[k]) return;
        const updated = { ...nextConfigs[k] };
        delete updated.hide;
        if (Object.keys(updated).length === 0) {
          delete nextConfigs[k];
        } else {
          nextConfigs[k] = updated;
        }
      });
      return nextConfigs;
    });
  };

  const applyCommandBarPreset = (presetKey) => {
    const specialToolKeys = [
      'automate', 'automateCreateRule', 'automateManageRules', 'integrate',
      'powerAutomate', 'powerAutomateCreateFlow', 'powerAutomateSeeFlows', 'powerAutomateConfigureFlows',
      'powerApps', 'powerAppsCreateApp', 'powerAppsSeeAllApps', 'powerAppsCustomizeForms',
      'rules', 'rulesCommand', 'workflowsCommand', 'quickStepsCommand', 'approvalsCommand',
      'aiBuilder', 'aiBuilderCreate', 'aiBuilderGoto', 'alertMe', 'manageAlert',
      'createCopilot', 'copilotCreate', 'Copilot',
      'export', 'exportExcel', 'exportCSV', 'powerBI', 'powerBIVisualizeList', 'sync', 'syncCommand'
    ];

    if (presetKey === 'full') {
      setHiddenCommands((prev) => {
        const reset = { ...prev };
        Object.keys(reset).forEach((k) => { reset[k] = false; });
        return reset;
      });
      setCommandConfigs({});
    } else if (presetKey === 'no-tools') {
      setHiddenCommands((prev) => {
        const next = { ...prev };
        Object.keys(next).forEach((k) => { next[k] = false; });
        specialToolKeys.forEach((k) => {
          if (next[k] !== undefined) next[k] = true;
        });
        return next;
      });
      setCommandConfigs({});
    } else if (presetKey === 'add-only-no-delete') {
      const keysToHide = [
        'delete', 'editInGridView', 'moveTo', 'emptyRecycleBin',
        ...specialToolKeys
      ];
      setHiddenCommands((prev) => {
        const next = { ...prev };
        Object.keys(next).forEach((k) => { next[k] = false; });
        keysToHide.forEach((k) => {
          if (next[k] !== undefined) next[k] = true;
        });
        return next;
      });
      setCommandConfigs({});
    }
  };

  const updateCommandConfig = (key, prop, value) => {
    if (prop === 'hide') {
      if (value === true || value === 'true') {
        setHiddenCommands((hPrev) => ({ ...hPrev, [key]: true }));
      } else if (value === false || value === 'false' || (typeof value === 'string' && value.trim().startsWith('='))) {
        setHiddenCommands((hPrev) => ({ ...hPrev, [key]: false }));
      }
    }

    setCommandConfigs((prev) => {
      const current = prev[key] || {};
      const updated = { ...current, [prop]: value };

      const clean = {};
      Object.entries(updated).forEach(([p, v]) => {
        if (p === 'primary' && v !== true) return;
        if (v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0)) {
          clean[p] = v;
        }
      });

      if (Object.keys(clean).length === 0) {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      }

      return { ...prev, [key]: clean };
    });
  };

  const resetCommandConfig = (key) => {
    setCommandConfigs((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  const addCustomCommand = (key, label) => {
    const cleanKey = key.trim();
    if (!cleanKey) return { success: false, error: 'Command key is required.' };
    const cleanLabel = label.trim() || cleanKey;
    if (customCommands.some((c) => c.key === cleanKey) || DEFAULT_HIDDEN_COMMANDS[cleanKey] !== undefined) {
      return { success: false, error: 'This command key already exists.' };
    }
    setCustomCommands((prev) => [...prev, { key: cleanKey, label: cleanLabel, category: 'custom' }]);
    setHiddenCommands((prev) => ({ ...prev, [cleanKey]: false }));
    return { success: true };
  };

  const removeCustomCommand = (key) => {
    setCustomCommands((prev) => prev.filter((c) => c.key !== key));
    setCommandConfigs((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    setHiddenCommands((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  const applyThemeColors = (primary, text = '#ffffff', footerBg = '#f3f2f1', footerText) => {
    setHeaderContainers((prev) => prev.map((hc) => ({
      ...hc,
      bgColor: primary,
      textColor: text
    })));
    setFooterContainers((prev) => prev.map((fc) => ({
      ...fc,
      bgColor: footerBg,
      textColor: footerText || primary
    })));
  };

  const resetForm = () => {
    const defaults = emptyDraft();
    setMasterFields(defaults.masterFields);
    setHeaderContainers(defaults.headerContainers);
    setBodySections(defaults.bodySections);
    setFooterContainers(defaults.footerContainers);
    setVisibilityRules(defaults.visibilityRules);
    setActiveVisRuleId(defaults.activeVisRuleId);
    setHiddenCommands(defaults.hiddenCommands);
    setCommandConfigs({});
    setCustomCommands([]);
    setCustomFieldName('');
    setCustomFieldLabel('');
    setCustomFieldType('text');
    setCustomFieldChoices('');
    writeStorage(DRAFT_STORAGE_KEY, defaults);
  };

  const generateHeaderJSON = () => {
    if (headerContainers.length === 0) return { $schema: SP_COLUMN_SCHEMA };

    const children = headerContainers.map((hc) => {
      const innerChildren = [];
      if (hc.showIcon) {
        innerChildren.push({
          elmType: 'span',
          attributes: { iconName: hc.icon, class: 'ms-font-xl' },
          style: { 'margin-right': '16px', display: hc.iconVis || 'block' }
        });
      }
      if (hc.title) {
        innerChildren.push({
          elmType: 'div',
          attributes: { class: `${hc.textSize} ms-fontWeight-semibold` },
          style: { display: hc.titleVis || 'block' },
          txtContent: hc.title
        });
      }
      return {
        elmType: 'div',
        attributes: { class: 'ms-padding-20' },
        style: {
          padding: '20px 24px',
          'background-color': hc.bgColor,
          color: hc.textColor,
          display: hc.containerVis || 'flex',
          'align-items': 'center',
          'justify-content': hc.align,
          'border-radius': '4px',
          'margin-bottom': '10px'
        },
        children: innerChildren
      };
    });

    if (children.length === 1) return { $schema: SP_COLUMN_SCHEMA, ...children[0] };
    return {
      $schema: SP_COLUMN_SCHEMA,
      elmType: 'div',
      style: { display: 'flex', 'flex-direction': 'column', width: '100%' },
      children
    };
  };

  const generateBodyJSON = () => ({
    sections: bodySections.map((sec) => ({
      displayname: sec.title,
      fields: sec.fields
    }))
  });

  const generateFooterJSON = () => {
    if (footerContainers.length === 0) return { $schema: SP_COLUMN_SCHEMA };

    const children = footerContainers.map((fc) => {
      const innerChildren = [];
      if (fc.text) {
        innerChildren.push({
          elmType: 'span',
          attributes: { class: fc.textSize },
          style: { display: fc.textVis || 'inline' },
          txtContent: fc.text
        });
      }
      if ((fc.links || []).length > 0) {
        const linkChildren = fc.links.map((link, idx) => ({
          elmType: 'a',
          txtContent: link.text,
          attributes: { target: '_blank', href: link.url },
          style: {
            color: fc.textColor !== '#605e5c' ? fc.textColor : '#0078d4',
            'text-decoration': 'none',
            'font-weight': '600',
            'margin-left': idx === 0 && !fc.text ? '0px' : '6px',
            'margin-right': '6px',
            'font-size': 'inherit'
          }
        }));
        innerChildren.push({
          elmType: 'span',
          attributes: { class: fc.textSize },
          style: { display: fc.linksVis || 'inline' },
          children: linkChildren
        });
      }
      return {
        elmType: 'div',
        style: {
          width: '100%',
          'text-align': fc.align,
          padding: '20px 24px',
          'background-color': fc.bgColor,
          color: fc.textColor,
          display: fc.containerVis || 'block'
        },
        children: innerChildren
      };
    });

    if (children.length === 1) {
      children[0].style['border-top'] = '1px solid #eaeaea';
      children[0].style['margin-top'] = '20px';
      return { $schema: SP_COLUMN_SCHEMA, ...children[0] };
    }

    return {
      $schema: SP_COLUMN_SCHEMA,
      elmType: 'div',
      style: {
        width: '100%',
        'border-top': '1px solid #eaeaea',
        'margin-top': '20px',
        display: 'flex',
        'flex-direction': 'column',
        overflow: 'hidden'
      },
      children
    };
  };

  const generateFieldVisibilityFormula = () => buildVisibilityFormula(visConditions, visLogicalOperator);

  const generateAllVisibilityFormulas = () => visibilityRules.map((rule) => ({
    id: rule.id,
    targetField: rule.targetField,
    formula: buildVisibilityFormula(rule.conditions, rule.logicalOperator)
  }));

  const generateCommandBarJSON = () => {
    const allKeys = new Set([
      ...Object.keys(hiddenCommands).filter((key) => hiddenCommands[key]),
      ...Object.keys(commandConfigs)
    ]);

    const commands = [];
    allKeys.forEach((key) => {
      const cfg = commandConfigs[key] || {};
      const isHidden = hiddenCommands[key];

      const cmdObj = { key };

      if (cfg.hide !== undefined && cfg.hide !== '') {
        cmdObj.hide = (cfg.hide === 'true' || cfg.hide === true) ? true : ((cfg.hide === 'false' || cfg.hide === false) ? false : cfg.hide);
      } else if (isHidden) {
        cmdObj.hide = true;
      }

      if (cfg.text && typeof cfg.text === 'string' && cfg.text.trim()) {
        cmdObj.text = cfg.text.trim();
      }
      if (cfg.title && typeof cfg.title === 'string' && cfg.title.trim()) {
        cmdObj.title = cfg.title.trim();
      }
      if (cfg.iconName !== undefined && cfg.iconName !== '') {
        cmdObj.iconName = cfg.iconName;
      }
      if (cfg.primary === true) {
        cmdObj.primary = true;
      }
      if (cfg.position !== undefined && cfg.position !== '' && !isNaN(Number(cfg.position))) {
        cmdObj.position = Number(cfg.position);
      }
      if (cfg.sectionType === 'Primary' || cfg.sectionType === 'Overflow') {
        cmdObj.sectionType = cfg.sectionType;
      }
      if (Array.isArray(cfg.selectionModes) && cfg.selectionModes.length > 0) {
        cmdObj.selectionModes = cfg.selectionModes;
      }

      if (Object.keys(cmdObj).length > 1) {
        commands.push(cmdObj);
      }
    });

    return { $schema: SP_ROW_SCHEMA, commandBarProps: { commands } };
  };

  const generateFullBundleJSON = () => ({
    $schema: BUNDLE_SCHEMA,
    version: '1.0',
    masterFields,
    header: generateHeaderJSON(),
    body: generateBodyJSON(),
    footer: generateFooterJSON(),
    commandBar: generateCommandBarJSON(),
    visibility: {
      targetField: visTargetField,
      logicalOperator: visLogicalOperator,
      conditions: visConditions,
      formula: generateFieldVisibilityFormula(),
      rules: visibilityRules.map((r) => ({
        id: r.id,
        targetField: r.targetField,
        logicalOperator: r.logicalOperator,
        conditions: r.conditions,
        formula: buildVisibilityFormula(r.conditions, r.logicalOperator)
      }))
    }
  });

  const parseHeaderPayload = (parsed) => {
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error("Invalid Header JSON: root must be a SharePoint formatting object.");
    }
    const nonSchemaKeys = Object.keys(parsed).filter((k) => k !== '$schema');
    if (nonSchemaKeys.length === 0) {
      return [];
    }
    if (parsed.sections || parsed.commandBarProps || parsed.commands) {
      throw new Error("Invalid Header JSON: payload appears to be a Body or Command Bar configuration, not a Header layout.");
    }
    if (!parsed.elmType && !Array.isArray(parsed.children) && parsed.txtContent === undefined) {
      throw new Error("Invalid Header JSON: must contain SharePoint formatting properties such as 'elmType' or 'children'.");
    }

    const findIconNode = (node) => {
      if (!node || typeof node !== 'object') return null;
      if (node.attributes?.iconName) return node;
      if (Array.isArray(node.children)) {
        for (const child of node.children) {
          const found = findIconNode(child);
          if (found) return found;
        }
      }
      return null;
    };

    const findTitleNode = (node, iconNode) => {
      if (!node || typeof node !== 'object') return null;
      if (Array.isArray(node.children)) {
        for (const child of node.children) {
          if (child === iconNode) continue;
          if (child.txtContent !== undefined && child.txtContent !== '') return child;
          const nested = findTitleNode(child, iconNode);
          if (nested) return nested;
        }
        const divFallback = node.children.find((c) => c !== iconNode && c.elmType === 'div' && !c.attributes?.iconName);
        if (divFallback) return divFallback;
      }
      return null;
    };

    const containers = [];
    const parseBlock = (block) => {
      const style = block.style || {};
      const isIcon = Array.isArray(block.children) ? findIconNode(block) : (block.attributes?.iconName ? block : null);
      const iconObj = isIcon ? isIcon.attributes.iconName : 'Info';
      const iconVisObj = isIcon ? (isIcon.style?.display || '') : '';

      const isTitle = findTitleNode(block, isIcon);
      const titleText = isTitle ? (isTitle.txtContent || '') : (block.txtContent || '');
      const titleSize = parseMsFontClass(isTitle ? isTitle.attributes?.class : block.attributes?.class, 'ms-font-xl');
      const titleVisObj = isTitle ? (isTitle.style?.display || '') : '';

      containers.push({
        id: generateId(),
        title: titleText,
        textSize: titleSize,
        titleVis: titleVisObj,
        showIcon: !!isIcon,
        icon: iconObj,
        iconVis: iconVisObj,
        bgColor: style['background-color'] || '#0078d4',
        textColor: style.color || '#ffffff',
        containerVis: style.display || '',
        align: style['justify-content'] || style['text-align'] || 'flex-start'
      });
    };

    if (parsed.children && parsed.elmType === 'div' && parsed.style?.['flex-direction'] === 'column') {
      parsed.children.forEach((child) => parseBlock(child));
    } else {
      parseBlock(parsed);
    }
    return containers;
  };

  const parseBodyPayload = (parsed) => {
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.sections)) {
      throw new Error("Invalid Body JSON: must contain a 'sections' array.");
    }
    const seenFields = new Set();
    return parsed.sections.map((sec, idx) => ({
      id: generateId(),
      title: sec.displayname || `Section ${idx + 1}`,
      fields: (Array.isArray(sec.fields) ? sec.fields : []).filter((f) => {
        if (!f || typeof f !== 'string' || seenFields.has(f)) return false;
        seenFields.add(f);
        return true;
      })
    }));
  };

  const parseFooterPayload = (parsed) => {
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error("Invalid Footer JSON: root must be a SharePoint formatting object.");
    }
    const nonSchemaKeys = Object.keys(parsed).filter((k) => k !== '$schema');
    if (nonSchemaKeys.length === 0) {
      return [];
    }
    if (parsed.sections || parsed.commandBarProps || parsed.commands) {
      throw new Error("Invalid Footer JSON: payload appears to be a Body or Command Bar configuration, not a Footer layout.");
    }
    if (!parsed.elmType && !Array.isArray(parsed.children) && parsed.txtContent === undefined) {
      throw new Error("Invalid Footer JSON: must contain SharePoint formatting properties such as 'elmType' or 'children'.");
    }

    const containers = [];
    const parseBlock = (block) => {
      const style = block.style || {};

      const findTextNode = (node) => {
        if (!Array.isArray(node.children)) return null;
        for (const child of node.children) {
          if (child.elmType === 'a') continue;
          if (child.txtContent !== undefined && child.txtContent !== '') return child;
          if (Array.isArray(child.children) && !child.children.some((lc) => lc.elmType === 'a')) {
            const nested = findTextNode(child);
            if (nested) return nested;
          }
        }
        return null;
      };

      const isText = findTextNode(block);
      const txtVal = isText ? (isText.txtContent || '') : (block.elmType !== 'a' ? (block.txtContent || '') : '');
      const txtSize = parseMsFontClass(isText ? isText.attributes?.class : block.attributes?.class, 'ms-font-m');
      const textVisObj = isText ? (isText.style?.display || '') : '';

      const linksWrapper = block.children?.find((c) => Array.isArray(c.children) && c.children.some((lc) => lc.elmType === 'a'));
      const directLinks = block.children?.filter((c) => c.elmType === 'a') || [];
      const linkNodes = linksWrapper ? linksWrapper.children.filter((lc) => lc.elmType === 'a') : directLinks;
      const linksVisObj = linksWrapper ? (linksWrapper.style?.display || '') : '';
      const linksArray = linkNodes.map((lnk) => ({
        id: generateId(),
        text: lnk.txtContent || 'Link',
        url: lnk.attributes?.href || '#'
      }));

      containers.push({
        id: generateId(),
        text: txtVal,
        textSize: txtSize,
        textVis: textVisObj,
        links: linksArray,
        linksVis: linksVisObj,
        bgColor: style['background-color'] || '#ffffff',
        textColor: style.color || '#605e5c',
        containerVis: style.display || '',
        align: style['text-align'] || style['justify-content'] || 'left'
      });
    };

    if (parsed.children && parsed.elmType === 'div' && parsed.style?.['flex-direction'] === 'column') {
      parsed.children.forEach((child) => parseBlock(child));
    } else {
      parseBlock(parsed);
    }
    return containers;
  };

  const parseCommandBarPayload = (parsed) => {
    let commands;
    if (Array.isArray(parsed)) {
      commands = parsed;
    } else if (parsed && typeof parsed === 'object' && Array.isArray(parsed.commandBarProps?.commands)) {
      commands = parsed.commandBarProps.commands;
    } else if (parsed && typeof parsed === 'object' && Array.isArray(parsed.commands)) {
      commands = parsed.commands;
    } else {
      throw new Error("Invalid Command Bar JSON: must contain 'commandBarProps.commands' (or a 'commands' array).");
    }

    const hidden = { ...DEFAULT_HIDDEN_COMMANDS };
    const newConfigs = {};
    const newCustomCommands = [];
    let validCount = 0;

    commands.forEach((cmd) => {
      if (!cmd || typeof cmd !== 'object' || typeof cmd.key !== 'string' || !cmd.key.trim()) return;
      validCount++;
      const key = cmd.key.trim();

      if (!COMMAND_LABELS[key] && !newCustomCommands.some((c) => c.key === key)) {
        newCustomCommands.push({
          key,
          label: (typeof cmd.text === 'string' && cmd.text.trim()) || key,
          category: 'custom'
        });
      }

      const cfg = {};
      if (cmd.hide !== undefined && cmd.hide !== '') {
        if (cmd.hide === true || cmd.hide === 'true') {
          hidden[key] = true;
        } else if (cmd.hide === false || cmd.hide === 'false') {
          hidden[key] = false;
          cfg.hide = false;
        } else {
          hidden[key] = false;
          cfg.hide = String(cmd.hide).trim();
        }
      }
      if (typeof cmd.text === 'string' && cmd.text.trim() !== '') cfg.text = cmd.text.trim();
      if (typeof cmd.title === 'string' && cmd.title.trim() !== '') cfg.title = cmd.title.trim();
      if (cmd.iconName !== undefined && cmd.iconName !== '') cfg.iconName = String(cmd.iconName);
      if (cmd.primary === true) cfg.primary = true;
      if (cmd.position !== undefined && cmd.position !== '' && !isNaN(Number(cmd.position))) {
        cfg.position = Number(cmd.position);
      }
      if (cmd.sectionType === 'Primary' || cmd.sectionType === 'Overflow') {
        cfg.sectionType = cmd.sectionType;
      }
      if (Array.isArray(cmd.selectionModes) && cmd.selectionModes.length > 0) {
        cfg.selectionModes = cmd.selectionModes;
      }

      if (Object.keys(cfg).length > 0) {
        newConfigs[key] = cfg;
      }
    });

    if (commands.length > 0 && validCount === 0) {
      throw new Error("Invalid Command Bar JSON: each command entry must include a string 'key'.");
    }

    return { hidden, newConfigs, newCustomCommands };
  };

  const importJSON = (jsonString, type) => {
    let parsed;
    try {
      parsed = JSON.parse(jsonString);
    } catch (syntaxErr) {
      return diagnoseJsonError(jsonString, syntaxErr);
    }

    try {
      if (!parsed || typeof parsed !== 'object') {
        return {
          success: false,
          error: 'Invalid JSON Object: Root must be a valid JSON object or array.',
          hint: 'Ensure your JSON payload starts with "{" or "["'
        };
      }

      const isExplicitSingleType = type === 'header' || type === 'body' || type === 'footer' || type === 'commandbar';
      const hasBundleKeys = !Array.isArray(parsed) && (
        parsed.header !== undefined ||
        parsed.body !== undefined ||
        parsed.footer !== undefined ||
        parsed.commandBar !== undefined ||
        parsed.visibility !== undefined ||
        Array.isArray(parsed.masterFields)
      );
      const isBundlePayload = type === 'bundle' || (
        !isExplicitSingleType &&
        (parsed.$schema === BUNDLE_SCHEMA || hasBundleKeys)
      );

      if (isBundlePayload) {
        if (!hasBundleKeys) {
          throw new Error('Invalid Full Bundle JSON: expected a workspace bundle containing header, body, footer, commandBar, masterFields, or visibility.');
        }

        const nextHeader = parsed.header !== undefined ? parseHeaderPayload(parsed.header) : null;
        const nextSections = parsed.body !== undefined ? parseBodyPayload(parsed.body) : null;
        const nextFooter = parsed.footer !== undefined ? parseFooterPayload(parsed.footer) : null;
        const nextCommandBar = parsed.commandBar !== undefined ? parseCommandBarPayload(parsed.commandBar) : null;

        if (Array.isArray(parsed.masterFields) && parsed.masterFields.length > 0) {
          const baseFields = [...parsed.masterFields];
          if (nextSections) {
            const names = new Set(baseFields.map((mf) => mf.name.toLowerCase()));
            nextSections.forEach((sec) => {
              sec.fields.forEach((f) => {
                if (!names.has(f.toLowerCase())) {
                  names.add(f.toLowerCase());
                  baseFields.push({ name: f, label: f, type: 'text' });
                }
              });
            });
          }
          setMasterFields(baseFields);
        } else if (nextSections) {
          setMasterFields((prev) => {
            const names = new Set(prev.map((mf) => mf.name.toLowerCase()));
            const fieldsToAdd = [];
            nextSections.forEach((sec) => {
              sec.fields.forEach((f) => {
                if (!names.has(String(f).toLowerCase())) {
                  names.add(String(f).toLowerCase());
                  fieldsToAdd.push({ name: f, label: f, type: 'text' });
                }
              });
            });
            return fieldsToAdd.length ? [...prev, ...fieldsToAdd] : prev;
          });
        }

        if (nextHeader !== null) setHeaderContainers(nextHeader);
        if (nextSections !== null) setBodySections(nextSections);
        if (nextFooter !== null) setFooterContainers(nextFooter);
        if (nextCommandBar !== null) {
          setHiddenCommands(nextCommandBar.hidden);
          setCommandConfigs(nextCommandBar.newConfigs);
          setCustomCommands(nextCommandBar.newCustomCommands);
        }
        if (parsed.visibility && typeof parsed.visibility === 'object') {
          if (Array.isArray(parsed.visibility.rules) && parsed.visibility.rules.length > 0) {
            const importedRules = parsed.visibility.rules.map((r) => ({
              id: r.id || generateId(),
              targetField: r.targetField || 'Status',
              logicalOperator: r.logicalOperator || 'AND',
              conditions: Array.isArray(r.conditions) && r.conditions.length ? r.conditions : DEFAULT_VIS_CONDITIONS
            }));
            setVisibilityRules(importedRules);
            setActiveVisRuleId(importedRules[0].id);
          } else {
            const newId = generateId();
            setVisibilityRules([
              {
                id: newId,
                targetField: parsed.visibility.targetField || 'Status',
                logicalOperator: parsed.visibility.logicalOperator || 'AND',
                conditions: parsed.visibility.conditions?.length ? parsed.visibility.conditions : DEFAULT_VIS_CONDITIONS
              }
            ]);
            setActiveVisRuleId(newId);
          }
        }
        return { success: true };
      }

      if (type === 'header') {
        setHeaderContainers(parseHeaderPayload(parsed));
        return { success: true };
      }

      if (type === 'body') {
        const sections = parseBodyPayload(parsed);
        setMasterFields((prev) => {
          const names = new Set(prev.map((mf) => mf.name.toLowerCase()));
          const fieldsToAdd = [];
          sections.forEach((sec) => {
            sec.fields.forEach((f) => {
              if (!names.has(String(f).toLowerCase())) {
                names.add(String(f).toLowerCase());
                fieldsToAdd.push({ name: f, label: f, type: 'text' });
              }
            });
          });
          return fieldsToAdd.length ? [...prev, ...fieldsToAdd] : prev;
        });
        setBodySections(sections);
        return { success: true };
      }

      if (type === 'footer') {
        setFooterContainers(parseFooterPayload(parsed));
        return { success: true };
      }

      if (type === 'commandbar') {
        const { hidden, newConfigs, newCustomCommands } = parseCommandBarPayload(parsed);
        setHiddenCommands(hidden);
        setCommandConfigs(newConfigs);
        setCustomCommands(newCustomCommands);
        return { success: true };
      }

      throw new Error(`Unsupported import type: ${type}`);
    } catch (e) {
      return { success: false, error: e.message };
    }
  };

  const presets = {
    helpdesk: {
      header: [
        {
          id: 1,
          title: "='Support Ticket: ' + [$Title] + ' (' + [$Priority] + ')'",
          textSize: 'ms-font-xl',
          titleVis: '',
          showIcon: true,
          icon: 'DietPlanNotebook',
          iconVis: '',
          bgColor: '#005a9e',
          textColor: '#ffffff',
          containerVis: '',
          align: 'flex-start'
        }
      ],
      body: [
        { id: 1, title: 'Ticket Information', fields: ['Title', 'Priority', 'Status'] },
        { id: 2, title: 'Issue Details', fields: ['Description', 'AssignedTo'] },
        { id: 3, title: 'Dates & Times', fields: ['Created', 'Modified'] }
      ],
      footer: [
        {
          id: 1,
          text: "='Created on ' + [$Created] + ' by ' + [$Author.title]",
          textSize: 'ms-font-m',
          textVis: '',
          links: [{ id: 1, text: 'Submit Escalation', url: 'https://escalations.company.com' }],
          linksVis: '',
          bgColor: '#f3f2f1',
          textColor: '#323130',
          containerVis: '',
          align: 'center'
        }
      ]
    },
    tracker: {
      header: [
        {
          id: 1,
          title: "='Project Phase: ' + [$Title]",
          textSize: 'ms-font-xl',
          titleVis: '',
          showIcon: true,
          icon: 'TimelineProgress',
          iconVis: '',
          bgColor: '#d83b01',
          textColor: '#ffffff',
          containerVis: '',
          align: 'flex-start'
        }
      ],
      body: [
        { id: 1, title: 'Project Overview', fields: ['Title', 'Status'] },
        { id: 2, title: 'Timeline & Deadline', fields: ['StartDate', 'DueDate', 'AssignedTo'] },
        { id: 3, title: 'System Audits', fields: ['Editor'] }
      ],
      footer: [
        {
          id: 1,
          text: "='Last modified by ' + [$Editor.title] + ' on ' + [$Modified]",
          textSize: 'ms-font-m',
          textVis: '',
          links: [{ id: 1, text: 'Project Hub', url: 'https://teams.company.com' }],
          linksVis: '',
          bgColor: '#faf9f8',
          textColor: '#605e5c',
          containerVis: '',
          align: 'left'
        }
      ]
    }
  };

  const loadPreset = (presetKey) => {
    const data = presets[presetKey];
    if (!data) return;
    if (data.header) setHeaderContainers(data.header);
    if (data.body) {
      setMasterFields((prev) => {
        const names = new Set(prev.map((mf) => mf.name.toLowerCase()));
        const additions = [];
        data.body.forEach((sec) => {
          sec.fields.forEach((f) => {
            if (!names.has(f.toLowerCase())) {
              names.add(f.toLowerCase());
              const defaultMatch = DEFAULT_MASTER_FIELDS.find((df) => df.name === f);
              additions.push(defaultMatch || { name: f, label: f, type: 'text' });
            }
          });
        });
        return additions.length ? [...prev, ...additions] : prev;
      });
      setBodySections(data.body);
    }
    if (data.footer) setFooterContainers(data.footer);
  };

  const saveCustomPreset = (name) => {
    if (!name.trim()) return { success: false, error: 'Name is required.' };
    const config = {
      header: headerContainers,
      body: bodySections,
      footer: footerContainers,
      visibility: { visLogicalOperator, visTargetField, visConditions, rules: visibilityRules },
      commands: hiddenCommands,
      commandConfigs,
      customCommands,
      masterFields
    };
    const saved = readStorage(PRESETS_STORAGE_KEY, {});
    saved[name.trim()] = config;
    writeStorage(PRESETS_STORAGE_KEY, saved);
    return { success: true };
  };

  const getCustomPresetsList = () => Object.keys(readStorage(PRESETS_STORAGE_KEY, {}));

  const loadCustomPreset = (name) => {
    const saved = readStorage(PRESETS_STORAGE_KEY, {});
    const data = saved[name];
    if (!data) return;
    if (data.header) setHeaderContainers(data.header);
    if (data.body) setBodySections(data.body);
    if (data.footer) setFooterContainers(data.footer);
    if (data.masterFields?.length) setMasterFields(data.masterFields);
    if (data.visibility) {
      if (Array.isArray(data.visibility.rules) && data.visibility.rules.length > 0) {
        setVisibilityRules(data.visibility.rules);
        setActiveVisRuleId(data.visibility.rules[0].id);
      } else {
        const newId = generateId();
        setVisibilityRules([
          {
            id: newId,
            targetField: data.visibility.visTargetField || 'Status',
            logicalOperator: data.visibility.visLogicalOperator || 'AND',
            conditions: data.visibility.visConditions?.length ? data.visibility.visConditions : DEFAULT_VIS_CONDITIONS
          }
        ]);
        setActiveVisRuleId(newId);
      }
    }
    if (data.commands) {
      const nextHidden = { ...DEFAULT_HIDDEN_COMMANDS, ...data.commands };
      (data.customCommands || []).forEach((c) => {
        if (nextHidden[c.key] === undefined) nextHidden[c.key] = false;
      });
      setHiddenCommands(nextHidden);
    }
    setCommandConfigs(data.commandConfigs || {});
    setCustomCommands(data.customCommands || []);
  };

  const deleteCustomPreset = (name) => {
    const saved = readStorage(PRESETS_STORAGE_KEY, {});
    delete saved[name];
    writeStorage(PRESETS_STORAGE_KEY, saved);
  };

  return {
    masterFields,
    customFieldName,
    setCustomFieldName,
    customFieldLabel,
    setCustomFieldLabel,
    customFieldType,
    setCustomFieldType,
    customFieldChoices,
    setCustomFieldChoices,
    addCustomField,
    updateFieldChoices,
    removeCustomField,
    bulkImportFields,
    headerContainers,
    addHeaderContainer,
    updateHeaderContainer,
    removeHeaderContainer,
    bodySections,
    addBodySection,
    updateBodySection,
    removeBodySection,
    addFieldToSection,
    removeFieldFromSection,
    moveFieldInSection,
    moveFieldToSection,
    reorderBodySections,
    reorderFieldsAcrossSections,
    footerContainers,
    addFooterContainer,
    updateFooterContainer,
    removeFooterContainer,
    addFooterLink,
    updateFooterLink,
    removeFooterLink,
    visibilityRules,
    activeVisRuleId: activeVisRule.id,
    addVisibilityRule,
    selectVisibilityRule,
    removeVisibilityRule,
    visLogicalOperator,
    setVisLogicalOperator,
    visTargetField,
    setVisTargetField,
    visConditions,
    addVisibilityCondition,
    updateVisibilityCondition,
    removeVisibilityCondition,
    hiddenCommands,
    handleCommandToggle,
    handleSelectAllCommands,
    handleCategoryCommandsToggle,
    applyCommandBarPreset,
    commandConfigs,
    updateCommandConfig,
    resetCommandConfig,
    customCommands,
    addCustomCommand,
    removeCustomCommand,
    applyThemeColors,
    resetForm,
    generateHeaderJSON,
    generateBodyJSON,
    generateFooterJSON,
    generateFieldVisibilityFormula,
    generateAllVisibilityFormulas,
    generateCommandBarJSON,
    generateFullBundleJSON,
    importJSON,
    loadPreset,
    saveCustomPreset,
    loadCustomPreset,
    deleteCustomPreset,
    getCustomPresetsList,
    undo,
    redo,
    canUndo,
    canRedo
  };
};
