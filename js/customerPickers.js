import { bindPicker, byName, clean, pickerHtml, same } from './picker.js';
import { everyPerson } from './companies.js';
import { openDialog } from './queueDialogs.js';
import { load, save } from './store.js';
import { everyAccount } from '../revenue-ops/js/timing-data.js';

// Who a quote is for, on the Pricing Calculator: the company, the person asking, and their job title. Both lists come from the
// same companies as Mission Control and the Timing Engine. A company added here joins that list, in this browser, so other pages
// find it too. A name added here is remembered with its title, for the next quote.
const GROUPS = [
  ['Added by you', (a) => a.added], ['In the pipeline', (a) => a.deal], ['Current customers', (a) => a.customer], ['Signups', (a) => a.tab === 'plg'],
  ['Nurture', (a) => a.tab === 'nurture'], ['YC', (a) => a.tab === 'yc'], ['Target', () => true],
];
// Each company is in the first group that fits it.
export function companyGroups() {
  const lists = GROUPS.map(() => []);
  for (const a of everyAccount()) lists[GROUPS.findIndex(([, fits]) => fits(a))].push({ name: a.name, note: a.added ? '' : a.deal ? a.stage : a.industry });
  return GROUPS.map(([title], i) => [title, lists[i].sort(byName)]).filter(([, list]) => list.length);
}

const people = () => [...(load().addedPeople || []), ...everyPerson()];
function personGroups(company) {
  const here = [], others = [];
  for (const p of people()) {
    if (company && same(p.company, company)) here.push({ ...p, note: p.title });
    else others.push({ ...p, note: [p.title, p.company].filter(Boolean).join(', ') });
  }
  return [[`People at ${company}`, here.sort(byName)], [company ? 'Other companies' : 'People at every company', others.sort(byName)]].filter(([, list]) => list.length);
}
// The same people listed by title, to find someone when only their title is known.
function titleGroups(company, person) {
  const here = [], others = [];
  for (const p of people()) {
    if (!p.title) continue;
    const isHere = company && same(p.company, company);
    (isHere ? here : others).push({ name: p.title, note: isHere ? p.name : [p.name, p.company].filter(Boolean).join(', '), person: p, on: Boolean(isHere && same(p.name, person)) });
  }
  const byTitle = (a, b) => byName(a, b) || byName(a.person, b.person);
  return [[`Titles at ${company}`, here.sort(byTitle)], [company ? 'Other companies' : 'Titles at every company', others.sort(byTitle)]].filter(([, list]) => list.length);
}
// The title of the person with this name: at the company picked, or anywhere when everyone with that name has the same one.
function titleOf(name, company) {
  if (!name.trim()) return '';
  const found = people().filter((p) => same(p.name, name));
  const here = found.filter((p) => company && same(p.company, company));
  if (here.length) return here[0].title;
  const titles = [...new Set(found.map((p) => p.title))];
  return titles.length === 1 ? titles[0] : '';
}

export const customerFields = () => `
  ${pickerHtml({ name: 'company', label: 'Company name', list: 'Companies', hint: 'Search or pick a company', below: '<small data-wrong role="alert"></small>' })}
  ${pickerHtml({ name: 'person', label: 'Who is inquiring', list: 'People', hint: 'Search or add a name' })}
  ${pickerHtml({ name: 'title', label: 'Search by title', list: 'Titles', hint: 'Search or add a title', below: '<small data-from></small>' })}`;

// Asks for a name when nothing new was typed.
function askName(title, label, who, input, done) {
  let name = '';
  const { dlg, ready } = openDialog({
    title, who, go: title,
    body: `<label class="q-field" style="margin:18px 0">${label}<input class="q-input" maxlength="80" autocomplete="off" /></label>`,
    onContinue: () => { input.focus({ preventScroll: true }); done(name); },
  });
  const box = dlg.querySelector('input');
  box.addEventListener('input', () => { name = clean(box.value); ready(Boolean(name)); });
  box.focus();
}

// Adds a company to the list, in this browser, then calls done with its name.
export const companyAdder = (input, toast, done) => (typed) => {
  const add = (name) => {
    const known = everyAccount().find((a) => same(a.name, name));
    if (!known) {
      const mem = load();
      mem.addedCompanies = [...(mem.addedCompanies || []), name];
      save(mem);
      toast(`${name} added`);
    }
    done(known?.name || name);
  };
  if (typed) add(typed); else askName('Add company', 'Company name', 'It joins the list of companies, in this browser.', input, add);
};

// The page hears about every change from the input events of the three boxes.
export function bindCustomerFields(form, toast) {
  const { company, person, title } = form.elements;
  const from = form.querySelector('[data-from]');
  let ours = ''; // the title we filled in, which goes away again with the name. One they typed stays.
  let filling = false;
  const setTitle = (text) => {
    if (title.value.trim() && title.value !== ours) return;
    ours = text;
    filling = true;
    fillTitle(text);
    filling = false;
    from.textContent = text ? 'Filled in from our database' : '';
  };

  const fillCompany = bindPicker(form, {
    name: 'company', addLabel: 'Add company', none: 'No companies match.', groups: companyGroups,
    onAdd: companyAdder(company, toast, (name) => fillCompany(name)),
  });
  const fillPerson = bindPicker(form, {
    name: 'person', addLabel: 'Add name', none: 'Nobody matches.', groups: () => personGroups(company.value.trim()),
    // Someone from another company also fills in the company, unless there is one already.
    onPick: (p) => { if (!company.value.trim() && p.company) fillCompany(p.company); setTitle(p.title); },
    onAdd: (typed) => {
      const add = (name) => {
        const mem = load();
        const at = company.value.trim();
        if (!people().some((p) => same(p.name, name) && same(p.company, at))) {
          mem.addedPeople = [...(mem.addedPeople || []), { name, title: '', company: at }];
          save(mem);
          toast(`${name} added`);
        }
        fillPerson(name);
        title.focus({ preventScroll: true });
      };
      if (typed) add(typed); else askName('Add name', 'Name', 'We remember it with their title, in this browser.', person, add);
    },
  });
  // The title of a name added here is kept with it.
  const remember = () => {
    const mem = load();
    const p = mem.addedPeople?.find((x) => same(x.name, person.value) && same(x.company, company.value));
    if (p) { p.title = title.value.trim(); save(mem); }
  };
  const fillTitle = bindPicker(form, {
    name: 'title', addLabel: 'Add title', none: 'No titles match.', more: 'Type a title to find one.', groups: () => titleGroups(company.value.trim(), person.value),
    keepTyped: () => Boolean(person.value.trim()), // they may be typing the title of the person already filled in
    // Picking a title picks the person who has it.
    onPick: ({ person: p }) => {
      if (!company.value.trim() && p.company) fillCompany(p.company);
      fillPerson(p.name);
      ours = p.title;
    },
    onAdd: (typed) => {
      const add = (text) => { fillTitle(text); remember(); };
      if (typed) add(typed); else askName('Add title', 'Title', 'It goes on this quote.', title, add);
    },
  });
  const look = () => setTitle(titleOf(person.value, company.value));
  person.addEventListener('input', look);
  company.addEventListener('input', () => { if (person.value.trim()) look(); });
  title.addEventListener('input', (e) => { if (!filling) { ours = ''; from.textContent = ''; } });
  title.addEventListener('change', remember);
}
