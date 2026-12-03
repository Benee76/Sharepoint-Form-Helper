import React from 'react';

const CORE_TOKENS = [
  { token: '[$Title]', base: 'Title' },
  { token: '[$Created]', base: 'Created' },
  { token: '[$Modified]', base: 'Modified' },
  { token: '[$Author.title]', base: 'Author' },
  { token: '[$Editor.title]', base: 'Editor' },
  { token: '@me', base: '@me' }
];

export const VariableChips = ({ onInsert, masterFields = [] }) => {
  const coreBases = new Set(CORE_TOKENS.map((t) => t.base.toLowerCase()));
  const extraTokens = masterFields
    .filter((f) => f?.name && !coreBases.has(f.name.toLowerCase()))
    .map((f) => ({
      token: f.type === 'user' ? `[$${f.name}.title]` : `[$${f.name}]`,
      base: f.name
    }));

  const allTokens = [...CORE_TOKENS, ...extraTokens];

  return (
    <div className="flex flex-wrap gap-1.5 mt-2">
      <span className="text-xs text-slate-500 dark:text-slate-400 font-medium flex items-center mr-1">Insert:</span>
      {allTokens.map(({ token }) => (
        <button
          key={token}
          type="button"
          onClick={() => onInsert(token)}
          className="text-[10px] bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded border border-slate-300 dark:border-slate-600 transition-colors font-mono"
        >
          {token}
        </button>
      ))}
    </div>
  );
};
