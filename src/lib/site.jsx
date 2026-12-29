import { KINGDOMS } from '../content/kingdoms.js';
import { CONTACT, DETAILS, FEST, FORMS, POLICY, SHIRT } from '../content/fest.js';
import { slugOf } from './slug.js';

// The whole site is static: events and settings come from src/content at build time.
const events = KINGDOMS.flatMap(k => k.groups.flatMap(g => g.events.map(name => {
  const slug = slugOf(name), d = DETAILS[slug] ?? {}, known = d.teamMax != null;
  return { slug, name, kingdom: k.id, grp: g.id, group_name: g.name, status: known ? 'set' : 'soon', suiit_only: k.id === 'aavahan',
    team_min: d.teamMin ?? d.teamMax ?? 1, team_max: d.teamMax ?? 1, fee_suiit: d.feeSuiit ?? 0, fee_outside: d.feeOutside ?? d.feeSuiit ?? 0,
    description: d.description, rules: d.rules, prize: d.prize, venue: d.venue, coordinator: d.coordinator, coordinator_phone: d.coordinatorPhone,
    starts_at: d.startsAt, ends_at: d.endsAt, form: d.form || FORMS[k.id] || '' };
})));

const SITE = {
  fest: { date_label: FEST.dateLabel, start: FEST.start, registration_open: FEST.registrationOpen, notice: FEST.notice },
  shirt: SHIRT, contact: CONTACT, policy: POLICY, events,
  kingdoms: KINGDOMS.map(k => ({ ...k, groups: k.groups.map(g => ({ ...g, events: events.filter(e => e.kingdom === k.id && e.grp === g.id) })) })),
};
export const useSite = () => SITE;
/** The Google Form for an event, or null while registration is closed. */
export const formOf = e => (FEST.registrationOpen && e?.form) || null;
