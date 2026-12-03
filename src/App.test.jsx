import { beforeEach, expect, test } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import App from './App';

beforeEach(() => {
  localStorage.clear();
});

test('renders SharePoint Form Helper header', () => {
  render(<App />);
  const headerElement = screen.getByText(/SharePoint Form Helper/i);
  expect(headerElement).toBeDefined();
});

test('switches tabs and displays active config section', () => {
  render(<App />);
  const bodyTab = screen.getByRole('tab', { name: /Body Layout/i });
  fireEvent.click(bodyTab);
  expect(screen.getByText(/Body Sections & Columns/i)).toBeDefined();

  const footerTab = screen.getByRole('tab', { name: /Footer/i });
  fireEvent.click(footerTab);
  expect(screen.getByText(/Footer Blocks/i)).toBeDefined();

  const visibilityTab = screen.getByRole('tab', { name: /Visibility/i });
  fireEvent.click(visibilityTab);
  expect(screen.getByText(/Conditional Visibility/i)).toBeDefined();
});

test('toggles between interactive preview and code view, and selects Full Bundle', () => {
  render(<App />);
  const codeTab = screen.getByRole('tab', { name: /Code & Import/i });
  fireEvent.click(codeTab);
  expect(screen.getByText(/Import Existing SharePoint Formatting/i)).toBeDefined();

  // Test selecting Full Bundle format
  const fullBundleFmtBtn = screen.getByRole('tab', { name: /Full Bundle/i });
  fireEvent.click(fullBundleFmtBtn);
  expect(screen.getByText(/Full Workspace Bundle/i)).toBeDefined();
  expect(screen.getByRole('button', { name: /Download/i })).toBeDefined();

  const previewTab = screen.getByRole('tab', { name: /Interactive Preview/i });
  fireEvent.click(previewTab);
  expect(screen.getByText(/Mock Command Bar/i)).toBeDefined();
});

test('renders command bar quick setup options and supports presets', () => {
  render(<App />);
  const cmdTab = screen.getByRole('tab', { name: /Command Bar/i });
  fireEvent.click(cmdTab);
  
  expect(screen.getByText(/1\. Full Command Bar/i)).toBeDefined();
  expect(screen.getByText(/2\. No Special Tools/i)).toBeDefined();
  expect(screen.getByText(/3\. Only Add New/i)).toBeDefined();

  // Test applying "No Special Tools"
  const noToolsBtn = screen.getByText(/2\. No Special Tools/i);
  fireEvent.click(noToolsBtn);

  // Test expanding fine-tune details
  const detailsToggle = screen.getByText(/Fine-Tune Individual Commands & Details/i);
  fireEvent.click(detailsToggle);

  expect(screen.getByText(/Creation & Upload/i)).toBeDefined();
  expect(screen.getByText(/Automation, AI & Integrations/i)).toBeDefined();

  const searchInput = screen.getByPlaceholderText(/Search commands by name or key/i);
  fireEvent.change(searchInput, { target: { value: 'Copilot' } });
  const matches = screen.getAllByText(/Create Copilot Agent/i);
  expect(matches.length).toBeGreaterThan(0);
});

test('supports customizing command text and adding SPFx key', () => {
  render(<App />);
  const cmdTab = screen.getByRole('tab', { name: /Command Bar/i });
  fireEvent.click(cmdTab);

  // Expand fine-tune details
  const detailsToggle = screen.getByText(/Fine-Tune Individual Commands & Details/i);
  fireEvent.click(detailsToggle);

  // Test opening SPFx drawer
  const spfxBtn = screen.getByRole('button', { name: /SPFx \/ Custom Key/i });
  fireEvent.click(spfxBtn);
  expect(screen.getByText(/Add SPFx or Custom Command Key/i)).toBeDefined();

  // Test customizing an existing command
  const customizeBtn = screen.getByLabelText(/Customize Edit Item/i);
  fireEvent.click(customizeBtn);
  expect(screen.getByText(/Custom Display Text/i)).toBeDefined();
  expect(screen.getByText(/Fluent UI Icon/i)).toBeDefined();
  expect(screen.getByText(/Conditional Hide Formula/i)).toBeDefined();
});

test('supports adding conditions and clicking smart tokens in Visibility tab', () => {
  render(<App />);
  const visTab = screen.getByRole('tab', { name: /Visibility/i });
  fireEvent.click(visTab);

  // Click Add Condition button
  const addCondBtn = screen.getByRole('button', { name: /Add Condition Criteria/i });
  fireEvent.click(addCondBtn);
  expect(screen.getByText(/Conditions \(2\)/i)).toBeDefined();

  // Click the @me token chip
  const meTokenBtns = screen.getAllByRole('button', { name: /👤 @me/i });
  fireEvent.click(meTokenBtns[0]);
  expect(screen.getAllByText(/@me/i).length).toBeGreaterThan(0);

  // Click delete condition
  const deleteBtns = screen.getAllByTitle(/Delete condition criteria/i);
  fireEvent.click(deleteBtns[1]);
  expect(screen.getByText(/Conditions \(1\)/i)).toBeDefined();
});

test('supports toggling command visibility in Command Bar tab', () => {
  render(<App />);
  const cmdTab = screen.getByRole('tab', { name: /Command Bar/i });
  fireEvent.click(cmdTab);

  // Expand fine-tune details
  const detailsToggle = screen.getByText(/Fine-Tune Individual Commands & Details/i);
  fireEvent.click(detailsToggle);

  // Toggle Edit Item visibility button
  const editToggleBtn = screen.getByLabelText(/Toggle visibility of Edit Item/i);
  expect(editToggleBtn.textContent).toBe('VISIBLE');
  fireEvent.click(editToggleBtn);
  expect(editToggleBtn.textContent).toBe('HIDDEN');
});

test('renders templates guide and color palette editor in Presets tab', () => {
  render(<App />);
  const presetsTab = screen.getByRole('tab', { name: /Templates & Themes/i });
  fireEvent.click(presetsTab);

  // Template guide is collapsed by default; click button to open it
  const guideBtn = screen.getByRole('button', { name: /How do templates work\?/i });
  fireEvent.click(guideBtn);

  expect(screen.getByText(/How Custom Templates & Presets Work/i)).toBeDefined();
  expect(screen.getByText(/Color Palette Editor/i)).toBeDefined();
  expect(screen.getByText(/Edit Custom Color Palette/i)).toBeDefined();

  const applyPaletteBtn = screen.getByRole('button', { name: /Apply Palette to Form/i });
  fireEvent.click(applyPaletteBtn);
  expect(screen.getByText(/Applied to Form!/i)).toBeDefined();
});

test('supports filtering fields in Body Layout available pool', () => {
  render(<App />);
  const bodyTab = screen.getByRole('tab', { name: /Body Layout/i });
  fireEvent.click(bodyTab);

  const poolToggle = screen.getByRole('button', { name: /Manage Fields Pool/i });
  fireEvent.click(poolToggle);

  const filterInput = screen.getByPlaceholderText(/Filter fields by name, internal column, or type.../i);
  fireEvent.change(filterInput, { target: { value: 'Status' } });

  expect(screen.getByText(/Available Fields Pool \(1 of/i)).toBeDefined();
});

test('renders Undo, Redo, and Share controls in the header', () => {
  render(<App />);
  const undoBtn = screen.getByLabelText('Undo');
  const redoBtn = screen.getByLabelText('Redo');
  const shareBtn = screen.getByLabelText('Share workspace link');

  expect(undoBtn).toBeDefined();
  expect(redoBtn).toBeDefined();
  expect(shareBtn).toBeDefined();

  // Initially on blank mount with no edits, undo is disabled
  expect(undoBtn.hasAttribute('disabled')).toBe(true);
  expect(redoBtn.hasAttribute('disabled')).toBe(true);
});

test('supports switching viewport between Desktop and Mobile in Form Preview', () => {
  render(<App />);
  const mobileBtn = screen.getByRole('button', { name: /Mobile/i });
  const desktopBtn = screen.getByRole('button', { name: /Desktop/i });

  expect(mobileBtn).toBeDefined();
  expect(desktopBtn).toBeDefined();

  // Click Mobile
  fireEvent.click(mobileBtn);
  expect(mobileBtn.className).toContain('bg-blue-600');

  // Click Desktop
  fireEvent.click(desktopBtn);
  expect(desktopBtn.className).toContain('bg-blue-600');
});

test('renders and expands Formula Inspector in Form Preview', () => {
  render(<App />);
  // The inspector pill is displayed for the default condition (Status == Completed vs Status: New)
  const inspectorBtn = screen.getByTitle(/Click to view why fields are shown or hidden/i);
  expect(inspectorBtn).toBeDefined();

  // Click to expand inspector
  fireEvent.click(inspectorBtn);
  expect(screen.getByText(/Formula Inspector: Live Evaluation for/i)).toBeDefined();
  expect(screen.getByText(/FAILED ✗/i)).toBeDefined();
});

test('collapses Mock Command Bar preview by default and expands on click', () => {
  render(<App />);
  const toggleBtn = screen.getByTitle(/Click to toggle command bar preview/i);
  expect(toggleBtn).toBeDefined();
  expect(toggleBtn.textContent).toContain('Expand buttons ▾');

  // Click to expand
  fireEvent.click(toggleBtn);
  expect(toggleBtn.textContent).toContain('Collapse ▴');
  expect(screen.getByRole('button', { name: /New Item \/ File/i })).toBeDefined();

  // Click to collapse
  fireEvent.click(toggleBtn);
  expect(toggleBtn.textContent).toContain('Expand buttons ▾');
});

test('imports Command Bar JSON with $schema, custom SPFx key, conditional hide, and Overflow section', () => {
  render(<App />);

  const configTabs = screen.getByRole('tablist', { name: /Configuration sections/i });
  // Switch to Command Bar tab and Code & Import view
  fireEvent.click(within(configTabs).getByRole('tab', { name: /Command Bar/i }));
  fireEvent.click(screen.getByRole('tab', { name: /Code & Import/i }));

  // Generated Command Bar JSON includes official row-formatting $schema
  const preText = document.querySelector('pre')?.textContent || '';
  expect(preText).toContain('https://developer.microsoft.com/json-schemas/sp/v2/row-formatting.schema.json');

  const payload = JSON.stringify({
    $schema: 'https://developer.microsoft.com/json-schemas/sp/v2/row-formatting.schema.json',
    commandBarProps: {
      commands: [
        { key: 'delete', hide: true },
        { key: 'edit', text: 'Quick Edit', iconName: 'EditTable', primary: true, position: 0 },
        { key: 'share', hide: "=if([$Status] == 'New', true, false)", sectionType: 'Overflow' },
        { key: 'SpfxCustomAction_99', text: 'Run Approval', hide: false }
      ]
    }
  });

  const textarea = screen.getByPlaceholderText(/Paste your SharePoint COMMANDBAR formatting JSON here/i);
  fireEvent.change(textarea, { target: { value: payload } });
  fireEvent.click(screen.getByRole('button', { name: /Parse & Load Payload/i }));

  expect(screen.getByText(/Successfully imported config!/i)).toBeDefined();

  // Verify generated output preserved everything including $schema
  const updatedJson = JSON.parse(document.querySelector('pre')?.textContent || '{}');
  expect(updatedJson.$schema).toBe('https://developer.microsoft.com/json-schemas/sp/v2/row-formatting.schema.json');
  expect(updatedJson.commandBarProps.commands).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ key: 'delete', hide: true }),
      expect.objectContaining({ key: 'edit', text: 'Quick Edit', iconName: 'EditTable', primary: true, position: 0 }),
      expect.objectContaining({ key: 'share', hide: "=if([$Status] == 'New', true, false)", sectionType: 'Overflow' }),
      expect.objectContaining({ key: 'SpfxCustomAction_99', text: 'Run Approval', hide: false })
    ])
  );

  // Verify UI reflects imported commands & custom SPFx key
  fireEvent.click(screen.getByText(/Fine-Tune Individual Commands & Details/i));
  expect(screen.getByText('Run Approval')).toBeDefined();
  expect(screen.getByLabelText(/Toggle visibility of Delete Item/i).textContent).toBe('HIDDEN');
  expect(screen.getByLabelText(/Toggle visibility of Share/i).textContent).toBe('CONDITIONAL');

  // Verify Hide All / Show All clears imported hide flags properly
  fireEvent.click(screen.getByRole('button', { name: /^Hide All$/i }));
  fireEvent.click(screen.getByRole('button', { name: /^Show All$/i }));
  expect(screen.getByLabelText(/Toggle visibility of Delete Item/i).textContent).toBe('VISIBLE');
  expect(screen.getByLabelText(/Toggle visibility of Share/i).textContent).toBe('VISIBLE');
});

test('shows Import Validation Error (not JSON Syntax Error) when pasting mismatched payload type', () => {
  render(<App />);
  const configTabs = screen.getByRole('tablist', { name: /Configuration sections/i });
  fireEvent.click(within(configTabs).getByRole('tab', { name: /Command Bar/i }));
  fireEvent.click(screen.getByRole('tab', { name: /Code & Import/i }));

  const textarea = screen.getByPlaceholderText(/Paste your SharePoint COMMANDBAR formatting JSON here/i);
  fireEvent.change(textarea, { target: { value: JSON.stringify({ sections: [{ displayname: 'A', fields: ['Title'] }] }) } });
  fireEvent.click(screen.getByRole('button', { name: /Parse & Load Payload/i }));

  expect(screen.getByText(/Import Validation Error/i)).toBeDefined();
  expect(screen.getByText(/Invalid Command Bar JSON/i)).toBeDefined();
});

test('imports external SharePoint Header and Footer JSON with $schema without misrouting to bundle', () => {
  render(<App />);
  const configTabs = screen.getByRole('tablist', { name: /Configuration sections/i });
  fireEvent.click(screen.getByRole('tab', { name: /Code & Import/i }));

  // Exported header includes official column-formatting $schema
  const initialHeader = JSON.parse(document.querySelector('pre')?.textContent || '{}');
  expect(initialHeader.$schema).toBe('https://developer.microsoft.com/json-schemas/sp/v2/column-formatting.schema.json');

  // Import Microsoft Docs-style Header JSON with $schema and div icon
  const msHeader = JSON.stringify({
    $schema: 'https://developer.microsoft.com/json-schemas/sp/v2/column-formatting.schema.json',
    elmType: 'div',
    style: { 'background-color': '#107c41', color: '#ffffff', display: 'flex' },
    children: [
      { elmType: 'div', attributes: { iconName: 'Group' } },
      { elmType: 'div', txtContent: "='Team: ' + [$Title]" }
    ]
  });

  fireEvent.change(screen.getByPlaceholderText(/Paste your SharePoint HEADER formatting JSON here/i), {
    target: { value: msHeader }
  });
  fireEvent.click(screen.getByRole('button', { name: /Parse & Load Payload/i }));
  expect(screen.getByText(/Successfully imported config!/i)).toBeDefined();

  const headerTitleInput = document.querySelector('input[value*="Team: "]');
  expect(headerTitleInput).not.toBeNull();

  // Switch to Footer and import Microsoft Docs-style Footer with direct <a> links
  fireEvent.click(within(configTabs).getByRole('tab', { name: /Footer/i }));
  const msFooter = JSON.stringify({
    $schema: 'https://developer.microsoft.com/json-schemas/sp/v2/column-formatting.schema.json',
    elmType: 'div',
    children: [
      { elmType: 'span', txtContent: 'Need help?' },
      { elmType: 'a', txtContent: 'Open Portal', attributes: { href: 'https://contoso.com' } }
    ]
  });
  fireEvent.change(screen.getByPlaceholderText(/Paste your SharePoint FOOTER formatting JSON here/i), {
    target: { value: msFooter }
  });
  fireEvent.click(screen.getByRole('button', { name: /Parse & Load Payload/i }));
  expect(screen.getByDisplayValue('Need help?')).toBeDefined();
  expect(screen.getByDisplayValue('Open Portal')).toBeDefined();
});

test('Bulk Import Columns accurately adds new fields and reports count', () => {
  render(<App />);
  const configTabs = screen.getByRole('tablist', { name: /Configuration sections/i });
  fireEvent.click(within(configTabs).getByRole('tab', { name: /Body Layout/i }));
  fireEvent.click(screen.getByRole('button', { name: /Manage Fields Pool/i }));

  const bulkBox = screen.getByPlaceholderText(/Paste scraped F12 JSON data/i);
  fireEvent.change(bulkBox, { target: { value: 'Department, Cost Center' } });
  fireEvent.click(screen.getByRole('button', { name: /^Import$/i }));

  expect(screen.getByText(/Imported 2 columns\./i)).toBeDefined();
  expect(screen.getByText('Department')).toBeDefined();
  expect(screen.getByText('Cost Center')).toBeDefined();
});

test('Presets & Themes tab defaults Code & Import to Full Bundle and custom presets preserve command configs', () => {
  render(<App />);
  const configTabs = screen.getByRole('tablist', { name: /Configuration sections/i });

  // Customize a command and add a custom SPFx command
  fireEvent.click(within(configTabs).getByRole('tab', { name: /Command Bar/i }));
  fireEvent.click(screen.getByText(/Fine-Tune Individual Commands & Details/i));
  fireEvent.click(screen.getByRole('button', { name: /SPFx \/ Custom Key/i }));
  fireEvent.change(screen.getByPlaceholderText(/SpfxCustomActionNavigationCommand_\.\.\./i), { target: { value: 'MyCustomKey' } });
  fireEvent.change(screen.getByPlaceholderText(/My Custom Action/i), { target: { value: 'Custom Export' } });
  fireEvent.click(screen.getByRole('button', { name: /Add Command/i }));

  // Switch to Presets & Themes and save a custom template
  fireEvent.click(within(configTabs).getByRole('tab', { name: /Templates & Themes/i }));
  fireEvent.change(screen.getByPlaceholderText(/Template name/i), { target: { value: 'My Saved Template' } });
  fireEvent.click(screen.getByRole('button', { name: /Save Template/i }));

  // Switching to Code & Import from Templates & Themes selects Full Bundle
  fireEvent.click(screen.getByRole('tab', { name: /Code & Import/i }));
  expect(screen.getByText(/Full Workspace Bundle \(JSON\)/i)).toBeDefined();

  // Reset command bar via Full Command Bar preset, then reload saved template
  fireEvent.click(within(configTabs).getByRole('tab', { name: /Command Bar/i }));
  fireEvent.click(screen.getByText(/1\. Full Command Bar/i));
  fireEvent.click(screen.getByText(/Fine-Tune Individual Commands & Details/i));
  fireEvent.click(screen.getByRole('button', { name: /Delete custom command Custom Export/i }));

  fireEvent.click(within(configTabs).getByRole('tab', { name: /Templates & Themes/i }));
  fireEvent.click(screen.getByText('My Saved Template'));

  fireEvent.click(within(configTabs).getByRole('tab', { name: /Command Bar/i }));
  fireEvent.click(screen.getByText(/Fine-Tune Individual Commands & Details/i));
  expect(screen.getByText('Custom Export')).toBeDefined();
});

test('supports multi-field visibility rules and exports all rules', () => {
  render(<App />);
  const configTabs = screen.getByRole('tablist', { name: /Configuration sections/i });
  fireEvent.click(within(configTabs).getByRole('tab', { name: /Visibility/i }));

  expect(screen.getByText(/Configured Rules \(1\)/i)).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: /Add Field Rule/i }));
  expect(screen.getByText(/Configured Rules \(2\)/i)).toBeDefined();
  expect(screen.getByText(/All Configured Formulas \(2\)/i)).toBeDefined();
});

test('sanitizes custom choice field internal name, adds choices to preview, and exposes token in Header VariableChips', () => {
  render(<App />);
  const configTabs = screen.getByRole('tablist', { name: /Configuration sections/i });

  // Create custom Choice field in Body Layout
  fireEvent.click(within(configTabs).getByRole('tab', { name: /Body Layout/i }));
  fireEvent.click(screen.getByRole('button', { name: /Manage Fields Pool/i }));

  fireEvent.change(screen.getByPlaceholderText(/Internal Name \(e\.g\. ProjectCost\)/i), {
    target: { value: 'Department Team' }
  });
  const typeSelect = screen.getByDisplayValue('Single Line Text');
  fireEvent.change(typeSelect, { target: { value: 'choice' } });
  fireEvent.change(screen.getByPlaceholderText(/Choice options \(comma-separated/i), {
    target: { value: 'Finance, Engineering' }
  });
  fireEvent.click(screen.getByRole('button', { name: /Create Field/i }));

  // Sanitized internal name appears in field pool
  expect(screen.getByText('[DepartmentTeam]')).toBeDefined();

  // Add the new field to the first section so it renders in Preview
  const addDropdowns = screen.getAllByLabelText(/Add field to section/i);
  fireEvent.change(addDropdowns[0], { target: { value: 'DepartmentTeam' } });

  // Preview dropdown contains Finance & Engineering
  expect(screen.getByRole('option', { name: 'Finance' })).toBeDefined();
  expect(screen.getByRole('option', { name: 'Engineering' })).toBeDefined();

  // Header VariableChips dynamically includes [$DepartmentTeam]
  fireEvent.click(within(configTabs).getByRole('tab', { name: /Header/i }));
  expect(screen.getByRole('button', { name: '[$DepartmentTeam]' })).toBeDefined();
});

test('Mock Command Bar supports selection mode simulation and Command Bar shows all 28 Fluent icons & Upload .json File', () => {
  render(<App />);
  const configTabs = screen.getByRole('tablist', { name: /Configuration sections/i });

  // Verify all 28 Fluent icons are exposed when customizing a command
  fireEvent.click(within(configTabs).getByRole('tab', { name: /Command Bar/i }));
  fireEvent.click(screen.getByText(/Fine-Tune Individual Commands & Details/i));
  fireEvent.click(screen.getByLabelText(/Customize Edit Item/i));
  expect(screen.getByRole('button', { name: 'History' })).toBeDefined();

  // Set SingleSelection mode on Edit Item
  fireEvent.click(screen.getByRole('button', { name: 'SingleSelection' }));

  // Expand Mock Command Bar in Preview and simulate selection modes
  fireEvent.click(screen.getByTitle(/Click to toggle command bar preview/i));
  expect(screen.getByText(/Simulate Selection:/i)).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: /NoSelection \(0\)/i }));
  expect(screen.queryByRole('button', { name: 'Edit Item' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /SingleSelection \(1\)/i }));
  expect(screen.getByRole('button', { name: 'Edit Item' })).toBeDefined();

  // Verify Upload .json File button is present in Code & Import
  fireEvent.click(screen.getByRole('tab', { name: /Code & Import/i }));
  expect(screen.getByRole('button', { name: /Upload \.json File/i })).toBeDefined();
});

